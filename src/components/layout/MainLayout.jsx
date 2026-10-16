import { Outlet } from 'react-router-dom';
import { useState } from 'react';
import { useIdleTimeout } from '../../hooks/useIdleTimeout';
import { Menu } from 'lucide-react';

// Shadcn UI Components
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
} from "@/components/ui/sheet";

// Sub-komponen yang telah dipisah untuk optimalisasi performa
import SidebarNav from './SidebarNav';
import SidebarProfile from './SidebarProfile';
import ScrollableContainer from './ScrollableContainer';

const MainLayout = () => {
  useIdleTimeout();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="h-dvh bg-slate-50 flex overflow-hidden">

      {/* 💻 SIDEBAR DESKTOP (Hidden on Mobile) */}
      <aside className="w-64 bg-white border-r border-slate-200/60 hidden lg:flex flex-col shadow-[4px_0_24px_rgba(0,0,0,0.02)] shrink-0 z-20">
        <div className="h-20 flex items-center px-8 border-b border-slate-200 shrink-0">
          <span className="font-black text-3xl text-teal-700 tracking-[0.2em]">SIPOSYA</span>
        </div>
        
        <SidebarNav />
        <SidebarProfile />
      </aside>

      {/* Konten Utama */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        
        {/* 📱 HEADER MOBILE (Hidden on Desktop) */}
        <header className="h-16 bg-white/80 backdrop-blur-md border-b border-slate-200/60 flex items-center justify-between px-4 lg:hidden shrink-0 shadow-sm z-30 sticky top-0">
          <span className="font-black text-2xl text-teal-700 tracking-[0.15em]">SIPOSYA</span>
          
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger className="p-2 text-slate-600 hover:bg-slate-100 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-500">
              <Menu size={24} />
            </SheetTrigger>
            <SheetContent side="left" className="w-[80vw] sm:w-80 p-0 flex flex-col">
              <SheetTitle className="sr-only">Menu Navigasi</SheetTitle>
              <div className="h-20 flex items-center px-8 border-b border-slate-200 shrink-0 bg-teal-50/50">
                <span className="font-black text-3xl text-teal-700 tracking-[0.2em]">SIPOSYA</span>
              </div>
              <SidebarNav onClose={() => setIsMobileMenuOpen(false)} />
              <SidebarProfile onClose={() => setIsMobileMenuOpen(false)} />
            </SheetContent>
          </Sheet>
        </header>

        {/* 🚀 AREA RENDER HALAMAN DINAMIS (Outlet) */}
        <ScrollableContainer>
          <Outlet />
        </ScrollableContainer>

      </main>
    </div>
  );
};

export default MainLayout;
