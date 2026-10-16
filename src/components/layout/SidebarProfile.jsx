import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { LogOut, UserCircle, ChevronUp } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const SidebarProfile = ({ onClose }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    const { serverOk } = await logout();
    toast.info('Anda telah keluar dari sistem.');
    if (!serverOk) {
      toast.warning('Server tidak dapat dihubungi. Sesi lokal sudah diakhiri, tetapi token di server baru kedaluwarsa otomatis nanti.');
    }
    navigate('/login', { replace: true });
  };

  return (
    <div className="px-4 py-3 border-t border-slate-200">
      <DropdownMenu>
        <DropdownMenuTrigger className="w-full focus:outline-none">
          <div className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors text-left cursor-pointer border border-transparent hover:border-slate-200">
            <div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-bold shrink-0">
              {user?.nama_lengkap?.charAt(0) || 'U'}
            </div>
            <div className="flex-1 min-w-0" title={user?.nama_lengkap}>
              <p className="text-sm font-semibold text-slate-900 truncate">{user?.nama_lengkap}</p>
              <p className="text-xs text-slate-500 capitalize truncate">{user?.role}</p>
            </div>
            <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" />
          </div>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <div className="flex flex-col space-y-1.5 p-3">
            <p className="text-sm font-medium leading-none text-slate-900 break-words">{user?.nama_lengkap}</p>
            <p className="text-xs leading-none text-slate-500 capitalize">
              {user?.role}
            </p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => { navigate('/profil'); if(onClose) onClose(); }} className="cursor-pointer py-2">
            <UserCircle className="mr-2 h-4 w-4" />
            <span>Lihat Profil</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50 py-2">
            <LogOut className="mr-2 h-4 w-4" />
            <span>Keluar</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export default SidebarProfile;
