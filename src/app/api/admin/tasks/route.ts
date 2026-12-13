import { desc, eq } from 'drizzle-orm';
import { checkAdminAccess } from '@/lib/auth/admin-guard';
import { getDb } from '@/lib/db';
import { aiTask, user, v3CreativeSession } from '@/lib/db/schema';

function extractImageUrl(taskResult?: string | null): string | null {
  if (!taskResult) return null;
  try {
    const parsed = JSON.parse(taskResult) as {
      imageUrls?: string[];
      images?: string[];
      url?: string;
    };
    return parsed.imageUrls?.[0] || parsed.images?.[0] || parsed.url || null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const access = await checkAdminAccess(req);
  if (!access.allowed) {
    return Response.json({ error: 'Admin access required' }, { status: 401 });
  }

  const db = getDb();
  const [tasks, boards] = await Promise.all([
    db
      .select({
        id: aiTask.id,
        userId: aiTask.userId,
        userEmail: user.email,
        userName: user.name,
        mediaType: aiTask.mediaType,
        provider: aiTask.provider,
        model: aiTask.model,
        prompt: aiTask.prompt,
        status: aiTask.status,
        costCredits: aiTask.costCredits,
        scene: aiTask.scene,
        taskResult: aiTask.taskResult,
        errorMessage: aiTask.errorMessage,
        createdAt: aiTask.createdAt,
        completedAt: aiTask.completedAt,
      })
      .from(aiTask)
      .leftJoin(user, eq(aiTask.userId, user.id))
      .orderBy(desc(aiTask.createdAt))
      .limit(80),
    db
      .select({
        id: v3CreativeSession.id,
        title: v3CreativeSession.title,
        vertical: v3CreativeSession.vertical,
        playbookSlug: v3CreativeSession.playbookSlug,
        generatedAssetsJson: v3CreativeSession.generatedAssetsJson,
        createdAt: v3CreativeSession.createdAt,
        updatedAt: v3CreativeSession.updatedAt,
        userEmail: user.email,
      })
      .from(v3CreativeSession)
      .leftJoin(user, eq(v3CreativeSession.userId, user.id))
      .orderBy(desc(v3CreativeSession.updatedAt))
      .limit(50),
  ]);

  return Response.json({
    tasks: tasks.map((t) => ({
      ...t,
      prompt: ['v3-studio','v3-stitch'].includes(t.scene) ? undefined : t.prompt,
      imageUrl: extractImageUrl(t.taskResult),
      taskResult: undefined,
    })),
    boards: boards.map((b) => ({
      ...b,
      assetCount: Array.isArray(b.generatedAssetsJson) ? b.generatedAssetsJson.length : 0,
      generatedAssetsJson: undefined,
    })),
  });
}
