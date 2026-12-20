'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import Sidebar, { links } from './Sidebar';
import Header from './Header';
import './portal.css';

export default function Layout({children}: {children: ReactNode}) {
  const [open,setOpen]=useState(false);
  const path = usePathname();
  const page = useRef<HTMLElement>(null);
  const previous = useRef(path);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = path;
    const element = page.current;
    if (from === path || !element?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const index = (route: string) => links.findIndex(([key]) => route === '/portal/' + key);
    const offset = index(path) < index(from) ? -9 : 9;
    const entrance = element.animate([
      { opacity: 0.45, transform: 'translateY(' + offset + 'px)' },
      { opacity: 1, transform: 'none' },
    ], { duration: 210, easing: 'cubic-bezier(.2,.75,.25,1)' });
    return () => entrance.cancel();
  }, [path]);

  useEffect(()=>{
    const close=(e:KeyboardEvent)=>{ if(e.key==='Escape')setOpen(false); };
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[]);
  return <div className="register-app">
    <Sidebar open={open} close={()=>setOpen(false)}/>
    <div className="shop-body">
      <Header open={open} show={()=>setOpen(true)}/>
      <main ref={page} className="shop-page">{children}</main>
    </div>
  </div>;
}
