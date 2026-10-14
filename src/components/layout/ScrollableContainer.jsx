import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';

const ScrollableContainer = ({ children }) => {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const scrollRef = useRef(null);
  const location = useLocation();

  // Reset scroll position ke atas saat pindah halaman
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo(0, 0);
    }
  }, [location.pathname]);

  const handleScroll = () => {
    if (scrollRef.current && scrollRef.current.scrollTop > 300) {
      setShowScrollTop(true);
    } else {
      setShowScrollTop(false);
    }
  };

  const scrollToTop = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div 
      ref={scrollRef}
      onScroll={handleScroll}
      className="flex-1 overflow-auto relative"
    >
      {children}
      
      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-24 right-4 md:right-8 p-3 bg-teal-600 text-white rounded-full shadow-[0_4px_14px_rgba(13,148,136,0.4)] hover:bg-teal-700 hover:-translate-y-1 transition-all z-[99] animate-in fade-in zoom-in duration-300"
          title="Kembali ke atas"
        >
          <ArrowUp size={20} className="stroke-[2.5px]" />
        </button>
      )}
    </div>
  );
};

export default ScrollableContainer;
