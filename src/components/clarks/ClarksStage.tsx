'use client';
import dynamic from 'next/dynamic';

// WebGL only in the browser
const ClarksPlayer = dynamic(() => import('./ClarksPlayer'), {
  ssr: false,
  loading: () => <div className="ck"><p className="ck-loading">Preparing the drawing…</p></div>,
});

export default function ClarksStage() {
  return <ClarksPlayer />;
}
