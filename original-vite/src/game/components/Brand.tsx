import type { MouseEvent } from 'react';
export function Wordmark({onHome}:{onHome?:()=>void}) {
  function navigate(event:MouseEvent<HTMLAnchorElement>) {
    if(onHome&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){event.preventDefault();onHome();}
  }
  return <a href={import.meta.env.BASE_URL} className="wordmark" onClick={navigate}>Doodle</a>;
}
