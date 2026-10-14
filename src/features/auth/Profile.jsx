import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import useAuthStore from '../../store/authStore';
import api from '../../lib/axios';
import { toast } from 'sonner';
import { Key, Activity, AlertCircle, LogOut, Eye, EyeOff } from 'lucide-react';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const Profile = () => {
  const { user, logout, updateUser } = useAuthStore();
  const navigate = useNavigate();

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Form untuk Update Profil
  const { 
    register: registerProfile, 
    handleSubmit: handleSubmitProfile, 
    formState: { errors: errorsProfile, isSubmitting: isSubmittingProfile } 
  } = useForm({
    defaultValues: {
      nama_lengkap: user?.nama_lengkap || '',
      username: user?.username || '',
      nip: user?.nip || '',
      jenis_kelamin: user?.jenis_kelamin || '',
      no_hp: user?.no_hp || '',
      alamat_lengkap: user?.alamat_lengkap || ''
    }
  });

  // Form untuk Ubah Sandi
  const { 
    register: registerPassword, 
    handleSubmit: handleSubmitPassword, 
    formState: { errors: errorsPassword, isSubmitting: isSubmittingPassword }, 
    reset: resetPassword 
  } = useForm();

  const onSubmitProfile = async (data) => {
    try {
      const response = await api.put('/auth/profile', data);
      updateUser(response.data.data); // Update global state
      toast.success('Profil berhasil diperbarui!');
    } catch (error) {
      if (error.response?.status === 422) {
        toast.error('Data tidak valid atau username sudah digunakan.');
      } else {
        toast.error('Gagal memperbarui profil.');
      }
    }
  };

  const onSubmitPassword = async (data) => {
    try {
      await api.put('/auth/password', {
        current_password: data.current_password,
        new_password: data.password,
        new_password_confirmation: data.password_confirmation
      });
      
      toast.success('Kata sandi berhasil diperbarui!');
      resetPassword(); // Kosongkan form sandi
    } catch (error) {
      if (error.response?.status === 422) {
        const errorMsg = error.response.data.message || 'Konfirmasi kata sandi tidak cocok.';
        toast.error(`Gagal: ${errorMsg}`);
      } else {
        toast.error('Terjadi kesalahan sistem. Silakan coba lagi nanti.');
      }
    }
  };

  const handleLogoutAll = async () => {    try {
      await api.post('/auth/logout-all');
      toast.success('Berhasil keluar dari semua perangkat.');
      logout();
      navigate('/login');
    } catch {
      toast.error('Gagal melakukan logout dari semua perangkat.');
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
      
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Profil Akun</h1>
        <p className="hidden md:block text-sm text-slate-500 mt-1">Kelola informasi pribadi dan keamanan sesi Anda.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Kolom Kiri: Informasi Pribadi */}
        <div className="space-y-6 lg:col-span-1">
        
        {/* Card Informasi & Update Profil */}
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div>
                <CardTitle className="text-xl text-slate-800">Informasi Pribadi</CardTitle>
                <CardDescription className="mt-1">
                  Perbarui data diri dan kontak Anda di sini.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitProfile(onSubmitProfile)} className="space-y-5">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nama_lengkap">Nama Lengkap</Label>
                  <Input 
                    id="nama_lengkap" 
                    {...registerProfile('nama_lengkap', { required: 'Nama lengkap wajib diisi' })}
                    className={errorsProfile.nama_lengkap ? 'border-red-500' : ''}
                  />
                  {errorsProfile.nama_lengkap && <p className="text-xs text-red-500">{errorsProfile.nama_lengkap.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <Input 
                    id="username" 
                    {...registerProfile('username', { required: 'Username wajib diisi' })}
                    className={errorsProfile.username ? 'border-red-500' : ''}
                  />
                  {errorsProfile.username && <p className="text-xs text-red-500">{errorsProfile.username.message}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nip">NIP (Opsional)</Label>
                  <Input 
                    id="nip" 
                    placeholder="Nomor Induk Pegawai"
                    {...registerProfile('nip')}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="jenis_kelamin">Jenis Kelamin</Label>
                  <select
                    id="jenis_kelamin"
                    className={`flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 ${errorsProfile.jenis_kelamin ? 'border-red-500' : 'border-slate-200'}`}
                    {...registerProfile('jenis_kelamin', { required: 'Jenis kelamin wajib dipilih' })}
                  >
                    <option value="">Pilih...</option>
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                  {errorsProfile.jenis_kelamin && <p className="text-xs text-red-500">{errorsProfile.jenis_kelamin.message}</p>}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="no_hp">Nomor HP</Label>
                <Input 
                  id="no_hp" 
                  placeholder="0812xxxxxxxx"
                  {...registerProfile('no_hp')}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="alamat_lengkap">Alamat Lengkap</Label>
                <Textarea 
                  id="alamat_lengkap" 
                  rows={3}
                  className="resize-none"
                  {...registerProfile('alamat_lengkap')}
                />
              </div>

              {user?.posyandus && user.posyandus.length > 0 && (
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 mt-4">
                  <div className="flex items-start gap-3 text-sm text-slate-600">
                    <Activity className="w-5 h-5 text-slate-400 mt-0.5" />
                    <div>
                      <p className="font-medium text-slate-900">Wilayah Tugas Anda</p>
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {user.posyandus.map(pos => (
                          <li key={pos.id} className="bg-white px-3 py-1 rounded-full text-xs font-medium border border-slate-200 text-teal-700">
                            {pos.nama_posyandu}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Button 
                  type="submit" 
                  disabled={isSubmittingProfile} 
                  className="bg-teal-600 hover:bg-teal-700 w-full sm:w-auto"
                >
                  {isSubmittingProfile ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
                </Button>
              </div>

            </form>
          </CardContent>
        </Card>
        </div>

        {/* Kolom Kanan: Keamanan */}
        <div className="space-y-6 lg:col-span-1">

        {/* Card Form Ganti Password */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="w-5 h-5 text-teal-600" />
              Ubah Kata Sandi
            </CardTitle>
            <CardDescription>
              Pastikan Anda menggunakan kombinasi huruf dan angka minimal 8 karakter demi keamanan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitPassword(onSubmitPassword)} className="space-y-6">
              
              <div className="space-y-2">
                <Label htmlFor="current_password">Kata Sandi Saat Ini</Label>
                <div className="relative">
                  <Input 
                    id="current_password" 
                    type={showCurrentPassword ? "text" : "password"} 
                    placeholder="Masukkan kata sandi lama Anda"
                    {...registerPassword('current_password', { required: 'Kata sandi saat ini wajib diisi' })}
                    className={`pr-10 [&::-ms-reveal]:hidden [&::-webkit-reveal]:hidden ${errorsPassword.current_password ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-teal-600 focus:outline-none"
                  >
                    {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errorsPassword.current_password && (
                  <p className="text-xs text-red-500 flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3 h-3" /> {errorsPassword.current_password.message}
                  </p>
                )}
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password">Kata Sandi Baru</Label>
                  <div className="relative">
                    <Input 
                      id="password" 
                      type={showNewPassword ? "text" : "password"} 
                      placeholder="Minimal 8 karakter"
                      {...registerPassword('password', { 
                        required: 'Kata sandi baru wajib diisi',
                        minLength: {
                          value: 8,
                          message: 'Kata sandi minimal 8 karakter'
                        }
                      })}
                      className={`pr-10 [&::-ms-reveal]:hidden [&::-webkit-reveal]:hidden ${errorsPassword.password ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-teal-600 focus:outline-none"
                    >
                      {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errorsPassword.password && (
                    <p className="text-xs text-red-500 flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3 h-3" /> {errorsPassword.password.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password_confirmation">Konfirmasi Kata Sandi Baru</Label>
                  <div className="relative">
                    <Input 
                      id="password_confirmation" 
                      type={showConfirmPassword ? "text" : "password"} 
                      placeholder="Ketik ulang kata sandi baru"
                      {...registerPassword('password_confirmation', { 
                        required: 'Konfirmasi kata sandi wajib diisi',
                        validate: (value, formValues) => value === formValues.password || 'Konfirmasi tidak cocok dengan kata sandi baru'
                      })}
                      className={`pr-10 [&::-ms-reveal]:hidden [&::-webkit-reveal]:hidden ${errorsPassword.password_confirmation ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-teal-600 focus:outline-none"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errorsPassword.password_confirmation && (
                    <p className="text-xs text-red-500 flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3 h-3" /> {errorsPassword.password_confirmation.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <Button 
                  type="submit" 
                  disabled={isSubmittingPassword} 
                  className="bg-teal-600 hover:bg-teal-700 w-full sm:w-auto"
                >
                  {isSubmittingPassword ? 'Menyimpan...' : 'Perbarui Kata Sandi'}
                </Button>
              </div>

            </form>
          </CardContent>
        </Card>

        {/* Card Manajemen Sesi */}
        <Card className="border-red-100">
          <CardHeader className="bg-red-50/50 border-b border-red-100 rounded-t-xl pb-4">
            <CardTitle className="flex items-center gap-2 text-red-700 text-lg">
              <LogOut className="w-5 h-5" />
              Keamanan Sesi
            </CardTitle>
            <CardDescription className="text-red-600/80">
              Pilihan ini akan mengeluarkan (logout) akun Anda dari semua perangkat (komputer, tablet, HP) yang sedang terhubung saat ini.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
              <p className="text-sm text-slate-600">
                Gunakan fitur ini jika Anda merasa akun Anda digunakan di perangkat yang tidak dikenal atau jika perangkat Anda hilang.
              </p>
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button 
                      variant="destructive" 
                      className="w-full sm:w-auto shrink-0 shadow-sm"
                    >
                      Logout Seluruh Perangkat
                    </Button>
                  }
                />
                <AlertDialogContent className="sm:max-w-md">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-red-600">Konfirmasi Keamanan</AlertDialogTitle>
                    <AlertDialogDescription>
                      Apakah Anda yakin ingin mengeluarkan (logout) akun ini dari <strong>seluruh perangkat</strong> yang sedang terhubung? Anda akan diminta untuk login kembali setelah ini.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Batal</AlertDialogCancel>
                    <AlertDialogAction onClick={handleLogoutAll} className="bg-red-600 hover:bg-red-700 text-white">
                      Ya, Logout Semua
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CardContent>
        </Card>
        </div>

      </div>
    </div>
  );
};

export default Profile;
