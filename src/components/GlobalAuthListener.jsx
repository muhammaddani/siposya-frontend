import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const GlobalAuthListener = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const handleUnauthorized = () => {
      // Navigate to login page
      navigate('/login', { replace: true });
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);

    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, [navigate]);

  return null; // Komponen ini tidak merender UI apa pun
};

export default GlobalAuthListener;
