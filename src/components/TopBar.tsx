import React from 'react';
import { ArrowLeftRight, LogIn } from 'lucide-react';
import { Language, TRANSLATIONS } from '../shared/i18n';
import { UserAccount } from '../shared/types';

export type ActiveView = 'landing' | 'donor' | 'rider' | 'ngo' | 'admin' | 'safety' | 'takeaway' | 'impact';

interface TopBarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  currentUser: UserAccount | null;
  onOpenAuth: () => void;
  language: Language;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  currentUser,
  onOpenAuth,
  language,
}) => {
  const t = TRANSLATIONS[language].nav;

  const navLinkClass = (isActive: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
      isActive
        ? 'border-violet-700 text-violet-900'
        : 'border-transparent text-slate-600 hover:text-[#1D1530]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-violet-200/70 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single clean wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="font-display text-xl font-bold tracking-tight text-violet-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          AnnaDaan Rush
        </button>

        {/* Zone 2: 4-5 concise single-line navigation links */}
        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-6">
          <button
            type="button"
            onClick={() => {
              onNavigate('landing');
              setTimeout(() => {
                document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
              }, 50);
            }}
            className={navLinkClass(activeView === 'landing')}
          >
            {t.howItWorks}
          </button>
          <button type="button" onClick={() => onNavigate('donor')} className={navLinkClass(activeView === 'donor')}>
            {t.donor}
          </button>
          <button type="button" onClick={() => onNavigate('rider')} className={navLinkClass(activeView === 'rider')}>
            {t.rider}
          </button>
          <button type="button" onClick={() => onNavigate('ngo')} className={navLinkClass(activeView === 'ngo')}>
            {t.ngo}
          </button>
          <button type="button" onClick={() => onNavigate('admin')} className={navLinkClass(activeView === 'admin')}>
            {t.admin}
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-violet-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {currentUser ? (
              <>
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                {`${currentUser.name.split(' ')[0]} · ${t.switchRole}`}
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {t.signIn}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile secondary nav strip kept compact within 15% sticky height */}
      <nav aria-label="Mobile Navigation" className="flex md:hidden items-center justify-around border-t border-slate-100 bg-white px-2 py-1.5 text-xs">
        <button type="button" onClick={() => onNavigate('landing')} className={navLinkClass(activeView === 'landing')}>
          Home
        </button>
        <button type="button" onClick={() => onNavigate('donor')} className={navLinkClass(activeView === 'donor')}>
          {t.donor}
        </button>
        <button type="button" onClick={() => onNavigate('rider')} className={navLinkClass(activeView === 'rider')}>
          {t.rider}
        </button>
        <button type="button" onClick={() => onNavigate('ngo')} className={navLinkClass(activeView === 'ngo')}>
          {t.ngo}
        </button>
        <button type="button" onClick={() => onNavigate('admin')} className={navLinkClass(activeView === 'admin')}>
          {t.admin}
        </button>
      </nav>
    </header>
  );
};
