import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { Button } from "./button";

/**
 * Komponen Pagination Reusable
 * 
 * @param {number} currentPage Halaman saat ini
 * @param {number} totalPages Total keseluruhan halaman
 * @param {function} onPageChange Callback ketika halaman diubah
 * @param {boolean} disabled Menonaktifkan semua interaksi saat loading
 */
export function Pagination({
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  disabled = false,
  totalData = null,
}) {
  if (totalPages <= 1) return null;

  // Fungsi pembantu untuk membuat daftar halaman (menambahkan elipsis jika terlalu banyak)
  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Jika halaman saat ini di awal
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, '...', totalPages);
      } 
      // Jika halaman saat ini di akhir
      else if (currentPage >= totalPages - 2) {
        pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } 
      // Jika halaman saat ini di tengah
      else {
        pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages);
      }
    }
    return pages;
  };

  return (
    <nav className="flex items-center justify-between w-full p-4 md:px-6">
      {/* Informasi Halaman (Hanya Desktop) */}
      <div className="hidden sm:block text-xs text-slate-500">
        Halaman <span className="font-medium text-slate-900">{currentPage}</span> dari{" "}
        <span className="font-medium text-slate-900">{totalPages}</span>
        {totalData && ` (${totalData} data)`}
      </div>

      {/* Kontrol Navigasi & Informasi Halaman (Mobile) */}
      <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-1">
        {/* Tombol Previous */}
        <Button
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1 || disabled}
          title="Halaman Sebelumnya"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        {/* Informasi Halaman (Hanya Mobile) */}
        <div className="sm:hidden text-xs text-slate-500 font-medium px-2">
          Halaman <span className="text-slate-900">{currentPage}</span> dari <span className="text-slate-900">{totalPages}</span>
          {totalData && ` (${totalData} data)`}
        </div>

        {/* Daftar Angka Halaman (Sembunyikan angka di HP, cukup prev/next dan status) */}
        <div className="hidden sm:flex items-center gap-1 mx-2">
          {getPageNumbers().map((page, index) => {
            if (page === '...') {
              return (
                <span key={`ellipsis-${index}`} className="px-2 text-slate-400">
                  <MoreHorizontal className="h-4 w-4" />
                </span>
              );
            }

            return (
              <Button
                key={`page-${page}`}
                variant={currentPage === page ? "default" : "outline"}
                size="icon"
                className={`h-7 w-7 text-xs ${currentPage === page ? 'bg-teal-600 hover:bg-teal-700' : ''}`}
                onClick={() => onPageChange(page)}
                disabled={disabled}
              >
                {page}
              </Button>
            );
          })}
        </div>

        {/* Tombol Next */}
        <Button
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages || disabled}
          title="Halaman Selanjutnya"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  );
}
