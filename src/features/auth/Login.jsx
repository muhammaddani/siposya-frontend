import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { toast } from 'sonner';
import { Loader2, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

const loginSchema = z.object({
  username: z.string().min(1, "Username wajib diisi"),
  password: z.string().min(1, "Kata sandi wajib diisi"),
});

const Login = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoggingIn } = useAuth();

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(loginSchema)
  });

  const onSubmit = async (data) => {
    try {
      // loginMutation menangani CSRF dan request login di useAuth
      const result = await login(data);
      
      if (result?.user) {
        toast.success('Login berhasil! Mengalihkan...');
        navigate('/', { replace: true });
      }
    } catch (error) {
      if (error.response?.status === 401) {
        toast.error('Username atau password Anda salah.');
      } else if (error.response?.status === 429) {
        toast.error(error.response?.data?.message || 'Terlalu banyak percobaan login. Coba lagi sebentar lagi.');
      } else if (error.response?.status === 422) {
        toast.error('Format input tidak valid. Periksa kembali form Anda.');
      } else {
        toast.error('Gagal terhubung ke server. Silakan coba lagi nanti.');
      }
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-white font-sans overflow-hidden">
      
      {/* KIRI - Visual (Sembunyi di Mobile) */}
      <div className="hidden lg:block lg:w-1/2 relative bg-slate-900 border-r border-slate-100 shadow-2xl z-10">
        <img 
          src="/hero_posyandu.jpg" 
          alt="Kegiatan Posyandu Muaro Bodi" 
          className="w-full h-full object-cover object-center"
        />
        {/* Sangat sedikit overlay hitam di atas dan bawah agar tepian foto lebih dramatis, namun tengahnya tetap utuh */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/20"></div>
      </div>

      {/* KANAN - Area Form Login */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center relative bg-white">
        
        {/* Soft Background Gradient Ornament di Kanan agar tidak putih polos */}
        <div className="absolute top-0 right-0 w-[40rem] h-[40rem] bg-teal-50 rounded-full blur-3xl opacity-60 -translate-y-1/2 translate-x-1/4 pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-[30rem] h-[30rem] bg-slate-50 rounded-full blur-3xl opacity-70 translate-y-1/3 -translate-x-1/4 pointer-events-none"></div>

        <div className="w-full max-w-md mx-auto px-6 py-8 sm:p-12 relative z-20">
          
          <div className="mb-6">
            <h2 className="text-4xl font-black text-teal-700 tracking-[0.2em] mb-2">SIPOSYA</h2>
            <p className="text-sm font-medium text-slate-600 tracking-tight sm:tracking-normal">
              Sistem Informasi Posyandu - <span className="text-teal-700 font-semibold">Puskesmas Muaro Bodi</span>
            </p>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit(onSubmit, () => { toast.error("Mohon periksa kembali isian form Anda, terdapat data yang belum lengkap atau tidak valid.", { id: "validation-error" }); })}>
            <div>
              <label htmlFor="username" className="block text-sm font-bold text-slate-700 mb-1.5">
                Username
              </label>
              <input
                id="username"
                type="text"
                autoComplete="username"
                className={`appearance-none block w-full px-5 py-3.5 border ${errors.username ? 'border-red-300 ring-1 ring-red-300' : 'border-slate-200'} rounded-xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition-all duration-200 bg-slate-50/50 hover:bg-slate-50 focus:bg-white text-slate-800`}
                placeholder="Masukkan username Anda"
                {...register('username', { required: 'Username wajib diisi' })}
              />
              {errors.username && (
                <p className="mt-2 text-sm text-red-600 font-medium">{errors.username.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-bold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className={`appearance-none block w-full px-5 py-3.5 pr-12 border ${errors.password ? 'border-red-300 ring-1 ring-red-300' : 'border-slate-200'} rounded-xl shadow-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition-all duration-200 bg-slate-50/50 hover:bg-slate-50 focus:bg-white text-slate-800 [&::-ms-reveal]:hidden [&::-webkit-reveal]:hidden`}
                  placeholder="Masukkan kata sandi Anda"
                  {...register('password', { required: 'Kata sandi wajib diisi' })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-teal-600 focus:outline-none transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="mt-2 text-sm text-red-600 font-medium">{errors.password.message}</p>
              )}
              <div className="flex justify-end mt-1.5">
                <a 
                  href="https://wa.me/6280000000000?text=Halo%20Admin%20SIPOSYA,%20saya%20butuh%20bantuan%20karena%20lupa%20password%20akun%20saya." 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-teal-600 hover:text-teal-700 transition-colors"
                >
                  Lupa password?
                </a>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full flex justify-center items-center py-4 px-4 border border-transparent rounded-xl shadow-md text-sm font-bold text-white bg-teal-600 hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-600 disabled:opacity-70 disabled:cursor-not-allowed transition-all duration-200 mt-6"
            >
              {isLoggingIn && <Loader2 className="w-5 h-5 mr-2 animate-spin" />}
              {isLoggingIn ? 'Memproses...' : 'Masuk'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-400 font-medium">
              Versi 1.0.0 &copy; {new Date().getFullYear()} Puskesmas Muaro Bodi
            </p>
          </div>
          
        </div>
      </div>
    </div>
  );
};

export default Login;
