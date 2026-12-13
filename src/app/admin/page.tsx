import { Suspense } from 'react';
import Operations from '@/components/Operations';

export default function AdminHome(){
  return <Suspense fallback={null}><Operations /></Suspense>;
}
