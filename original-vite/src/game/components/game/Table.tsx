import type { ReactNode } from 'react';
import { Wordmark } from '@/components/Brand';

type BoardLayoutProps = {
  nav?: ReactNode;
  onHome?: () => void;
  word: ReactNode;
  paper: ReactNode;
  below?: ReactNode;
  fieldHead?: ReactNode;
  field: ReactNode;
  fieldFoot?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
};

export function Table(props: BoardLayoutProps) {
  const { nav, onHome, word, paper, below, fieldHead, field, fieldFoot, footer, children } = props;
  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      <header className="relative z-30 mx-auto flex w-full max-w-[1680px] items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5 lg:px-8">
        <div className="doodle-brand flex min-w-0 items-center gap-2.5">
          <Wordmark onHome={onHome} />
          <span className="research-preview-label">research preview</span>
        </div>
        <nav className="flex items-center gap-2">{nav}</nav>
      </header>
      <main className="mx-auto w-full max-w-[1200px] px-4 pt-4 pb-5 sm:px-6 lg:px-8">
        <section className="table-word paper-col min-w-0 pb-4" aria-label="Drawing prompt">{word}</section>
        <div className="table-paper paper-col min-w-0">{paper}</div>
        <div className="table-tools paper-col min-w-0 pt-3">{below}</div>
        {fieldHead && <div className="pb-3">{fieldHead}</div>}
        <section className="table-bots min-w-0 pt-6" aria-label="Model guesses">{field}</section>
        <div className="table-bot-foot min-w-0 pt-3">{fieldFoot}</div>
      </main>
      {footer && <footer className="px-4 pb-5">{footer}</footer>}
      {children}
    </div>
  );
}
