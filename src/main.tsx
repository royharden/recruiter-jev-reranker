import { Review } from './Review';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Home />
  </StrictMode>
);

export function Home() {
  const [review,setReview] = useState(true);
  return <div className="min-h-screen bg-slate-50">
    <nav className="flex gap-6 bg-slate-900 text-white px-6 py-4 text-sm font-semibold">
      <button className={review?'text-teal-300':''} onClick={()=>setReview(true)}>Resume review</button>
      <button className={review?'':'text-teal-300'} onClick={()=>setReview(false)}>Profile search</button>
    </nav>
    <div hidden={!review}><Review /></div>
    <div hidden={review}><App /></div>
  </div>;
}
