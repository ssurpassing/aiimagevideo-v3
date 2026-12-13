#!/usr/bin/env bash
set -euo pipefail

DEPLOY_DIR="/opt/aiimagevideo-v3/deploy"
BACKUP_DIR="/opt/aiimagevideo-v3/backups"
mkdir -p "$BACKUP_DIR"

# Load server .env (contains POSTGRES_USER, POSTGRES_DB, BACKUP_ENCRYPTION_KEY)
set -a
source "$DEPLOY_DIR/.env"
set +a

STAMP="$(date -u +%Y%m%d_%H%M%S)"
RAND="$(openssl rand -hex 6)"
RAW_FILE="$BACKUP_DIR/aiiv_${STAMP}.sql.gz"
ENC_FILE="$BACKUP_DIR/aiiv_${STAMP}_${RAND}.sql.gz.enc"

# 1. Logical dump from local PostgreSQL 16
docker exec aiiv-postgres pg_dump -U "${POSTGRES_USER:-aiiv}" -d "${POSTGRES_DB:-aiimagevideo}" --no-owner --no-acl | gzip -9 > "$RAW_FILE"

# 2. Encrypt with AES-256-CBC + PBKDF2 so backups are safe even in a public-enabled R2 bucket
openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -salt \
  -in "$RAW_FILE" -out "$ENC_FILE" -pass env:BACKUP_ENCRYPTION_KEY

# Keep only encrypted archives locally (7-day rolling retention)
rm -f "$RAW_FILE"
find "$BACKUP_DIR" -name 'aiiv_*.sql.gz.enc' -mtime +7 -delete

# 3. Upload encrypted archive to Cloudflare R2 using credentials from local config table (AWS SigV4 via Python stdlib)
python3 - "$ENC_FILE" <<'PYEOF'
import datetime, hashlib, hmac, os, subprocess, sys, urllib.request

enc_path = sys.argv[1]

def get_cfg(name):
    res = subprocess.check_output([
        'docker', 'exec', 'aiiv-postgres', 'psql',
        '-U', os.environ.get('POSTGRES_USER', 'aiiv'),
        '-d', os.environ.get('POSTGRES_DB', 'aiimagevideo'),
        '-t', '-A', '-c', f"SELECT value FROM public.config WHERE name = '{name}' LIMIT 1;"
    ], text=True).strip()
    return res

account_id = os.environ.get('R2_BACKUP_ACCOUNT_ID') or get_cfg('r2_account_id')
access_key = os.environ.get('R2_BACKUP_ACCESS_KEY') or get_cfg('r2_access_key')
secret_key = os.environ.get('R2_BACKUP_SECRET_KEY') or get_cfg('r2_secret_key')
bucket = os.environ.get('R2_BACKUP_BUCKET') or get_cfg('r2_bucket_name')

if not (account_id and access_key and secret_key and bucket):
    print('R2 credentials missing; kept local encrypted backup only:', enc_path)
    sys.exit(0)

with open(enc_path, 'rb') as f:
    body = f.read()

host = f'{account_id}.r2.cloudflarestorage.com'
key = f'_private_db_backups/{os.path.basename(enc_path)}'
canonical_uri = f'/{bucket}/{key}'
now = datetime.datetime.now(datetime.timezone.utc)
amz_date = now.strftime('%Y%m%dT%H%M%SZ')
date_stamp = now.strftime('%Y%m%d')
region = 'auto'
service = 's3'

payload_hash = hashlib.sha256(body).hexdigest()
canonical_headers = (
    f'host:{host}\n'
    f'x-amz-content-sha256:{payload_hash}\n'
    f'x-amz-date:{amz_date}\n'
)
signed_headers = 'host;x-amz-content-sha256;x-amz-date'
canonical_request = '\n'.join([
    'PUT', canonical_uri, '', canonical_headers, signed_headers, payload_hash
])
credential_scope = f'{date_stamp}/{region}/{service}/aws4_request'
string_to_sign = '\n'.join([
    'AWS4-HMAC-SHA256', amz_date, credential_scope,
    hashlib.sha256(canonical_request.encode()).hexdigest()
])

def sign(k, msg):
    return hmac.new(k, msg.encode('utf-8'), hashlib.sha256).digest()

k_date = sign(('AWS4' + secret_key).encode('utf-8'), date_stamp)
k_region = sign(k_date, region)
k_service = sign(k_region, service)
k_signing = sign(k_service, 'aws4_request')
signature = hmac.new(k_signing, string_to_sign.encode('utf-8'), hashlib.sha256).hexdigest()

auth_header = (
    f'AWS4-HMAC-SHA256 Credential={access_key}/{credential_scope}, '
    f'SignedHeaders={signed_headers}, Signature={signature}'
)

req = urllib.request.Request(
    f'https://{host}{canonical_uri}',
    data=body,
    method='PUT',
    headers={
        'Host': host,
        'Content-Type': 'application/octet-stream',
        'x-amz-content-sha256': payload_hash,
        'x-amz-date': amz_date,
        'Authorization': auth_header,
    },
)
with urllib.request.urlopen(req, timeout=60) as resp:
    print(f'R2_BACKUP_OK status={resp.status} bytes={len(body)} key={key}')
PYEOF
