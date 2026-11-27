import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthPanel } from '../AuthPanel';
import { useAuth } from '../../context/AuthContext';

export function AuthPage() {
  const { user, loginWithResponse } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');

  if (user) {
    if (redirect) return <Navigate to={redirect} replace />;
    if (user.role === 'ADMIN' || user.role === 'FINANCE') {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return <Navigate to="/" replace />;
  }

  return (
    <div className="px-4 py-8">
      <AuthPanel
        onAuthenticated={(auth) => {
          loginWithResponse(auth);
          if (redirect) {
            navigate(redirect);
          } else if (auth.user.role === 'ADMIN' || auth.user.role === 'FINANCE') {
            navigate('/admin/dashboard');
          } else {
            navigate('/');
          }
        }}
      />
    </div>
  );
}
