import React, { useState, useEffect } from 'react';
import { TeaserPage } from './components/TeaserPage';
import { OfficialInvitation } from './components/OfficialInvitation';
import { ClassroomSeatShuffle } from './components/ClassroomSeatShuffle';
import { AdminDashboard } from './components/AdminDashboard';
import { SettlementReport } from './components/SettlementReport';
import { StudentCardBatchPrint } from './components/StudentCardBatchPrint';
import { EVENT_CONFIG } from './constants/eventConfig';
import { Compass, ShieldCheck, BookOpen, Receipt } from 'lucide-react';

type ViewMode = 'teaser' | 'main' | 'seat' | 'admin' | 'settlement' | 'print';

export const App: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const hash = window.location.hash.toLowerCase();
    const isAuth = sessionStorage.getItem('planet_admin_auth') === 'true';
    if (hash === '#print') return isAuth ? 'print' : 'admin';
    if (hash === '#seat') return isAuth ? 'seat' : 'admin';
    if (hash === '#settlement') return 'settlement';
    if (hash === '#admin') return 'admin';
    if (hash === '#teaser') return 'teaser';
    if (['#main', '#rsvp', '#timeline', '#lookbook', '#letter'].includes(hash)) return 'main';
    return EVENT_CONFIG.isTeaserMode ? 'teaser' : 'main';
  });

  // URL Hash 감지
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.toLowerCase();
      const isAuth = sessionStorage.getItem('planet_admin_auth') === 'true';
      if (hash === '#print') setViewMode(isAuth ? 'print' : 'admin');
      else if (hash === '#seat') setViewMode(isAuth ? 'seat' : 'admin');
      else if (hash === '#settlement') setViewMode('settlement');
      else if (hash === '#admin') setViewMode('admin');
      else if (hash === '#teaser') setViewMode('teaser');
      else if (['#main', '#rsvp', '#timeline', '#lookbook', '#letter'].includes(hash)) setViewMode('main');
      else setViewMode(EVENT_CONFIG.isTeaserMode ? 'teaser' : 'main');
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // 뷰 전환 시 최상단으로 스크롤
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [viewMode]);

  const changeView = (mode: ViewMode) => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const isAuth = sessionStorage.getItem('planet_admin_auth') === 'true';
    if ((mode === 'seat' || mode === 'print') && !isAuth) {
      setViewMode('admin');
      window.location.hash = 'admin';
      return;
    }
    setViewMode(mode);
    window.location.hash = mode;
  };

  const isAdminSection = viewMode === 'admin' || viewMode === 'seat' || viewMode === 'print';

  return (
    <div className="relative min-h-screen">
      {/* 화면 빠른 전환 플로팅 스위처 (모바일 중앙 하단 / 데스크톱 우측 하단) - 일반 참가자용 기본 메뉴 */}
      <aside 
        aria-label="화면 모드 전환"
        className="fixed bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 sm:left-auto sm:right-3 sm:translate-x-0 z-50 bg-[#16231b]/95 border border-[#ffffff]/30 rounded-full p-1 sm:p-1.5 text-[11px] sm:text-xs text-[#f7f5ed] font-serif flex items-center space-x-1 shadow-2xl backdrop-blur-md max-w-[calc(100vw-16px)] overflow-x-auto scrollbar-none"
      >
        <button
          onClick={() => changeView('teaser')}
          className={`px-2.5 py-1 sm:px-3 sm:py-1 rounded-full whitespace-nowrap transition-all ${viewMode === 'teaser' ? 'bg-[#b82828] text-white font-bold shadow-sm' : 'hover:bg-white/10 text-[#ccc]'}`}
          title="교실 칠판 티저"
        >
          칠판
        </button>
        <button
          onClick={() => changeView('main')}
          className={`px-2.5 py-1 sm:px-3 sm:py-1 rounded-full whitespace-nowrap transition-all ${viewMode === 'main' ? 'bg-[#b82828] text-white font-bold shadow-sm' : 'hover:bg-white/10 text-[#ccc]'}`}
          title="가정통신문 정식 안내"
        >
          가정통신문
        </button>
        <button
          onClick={() => changeView('settlement')}
          className={`px-2.5 py-1 sm:px-3 sm:py-1 rounded-full whitespace-nowrap transition-all flex items-center space-x-1 ${viewMode === 'settlement' ? 'bg-[#2e5238] text-white font-bold shadow-sm' : 'hover:bg-white/10 text-[#ccc]'}`}
          title="연말모임 1·2부 정산 보고서"
        >
          <Receipt className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          <span>정산 보고서</span>
        </button>
        <button
          onClick={() => changeView('admin')}
          className={`px-2.5 py-1 sm:px-3 sm:py-1 rounded-full whitespace-nowrap transition-all flex items-center space-x-1 ${isAdminSection ? 'bg-[#3b5998] text-white font-bold shadow-sm' : 'hover:bg-white/10 text-[#ccc]'}`}
          title="운영진 관리자 (자리배치 & 정산)"
        >
          <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          <span>관리자</span>
        </button>
      </aside>

      {/* 뷰 렌더링 */}
      {viewMode === 'teaser' && (
        <TeaserPage 
          onExploreFullPage={() => changeView('main')} 
          onGoToAdmin={() => changeView('admin')}
        />
      )}
      {viewMode === 'main' && (
        <OfficialInvitation 
          onBackToTeaser={() => changeView('teaser')} 
          onGoToAdmin={() => changeView('admin')}
          onGoToSettlement={() => changeView('settlement')}
        />
      )}
      {viewMode === 'seat' && (
        <ClassroomSeatShuffle onBack={() => changeView('admin')} />
      )}
      {viewMode === 'settlement' && (
        <SettlementReport 
          onBack={() => changeView(sessionStorage.getItem('planet_admin_auth') === 'true' ? 'admin' : 'main')} 
          onGoToSeat={sessionStorage.getItem('planet_admin_auth') === 'true' ? () => changeView('seat') : undefined} 
          onGoToTeaser={() => changeView('teaser')} 
        />
      )}
      {viewMode === 'admin' && (
        <AdminDashboard 
          onBack={() => changeView('main')} 
          onGoToSeat={() => changeView('seat')} 
          onGoToSettlement={() => changeView('settlement')}
          onGoToPrint={() => changeView('print')}
        />
      )}
      {viewMode === 'print' && (
        <StudentCardBatchPrint 
          onBack={() => changeView('admin')} 
          onGoToSeat={() => changeView('seat')}
        />
      )}
    </div>
  );
};

export default App;
