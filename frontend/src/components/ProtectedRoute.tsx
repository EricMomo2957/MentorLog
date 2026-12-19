import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { notifyToast } from './ui/ToastProvider';

interface ProtectedRouteProps {
    children: React.ReactNode;
    requiredRole?: 'admin' | 'student';
}

const ProtectedRoute = ({ children, requiredRole }: ProtectedRouteProps) => {
    const token = localStorage.getItem('token');
    const userRole = localStorage.getItem('role');
    const isUnauthorized = Boolean(token && requiredRole && userRole !== requiredRole);

    useEffect(() => {
        if (isUnauthorized) {
            notifyToast({
                type: 'error',
                title: 'Access Denied',
                message: 'You do not have permission to view that portal page.',
            });
        }
    }, [isUnauthorized]);

    if (!token) {
        return <Navigate to="/login" replace />;
    }

    if (isUnauthorized) {
        return <Navigate to={userRole === 'admin' ? '/admin-dashboard' : userRole === 'student' ? '/student-dashboard' : '/'} replace />;
    }

    return <>{children}</>;
};

export default ProtectedRoute;