import { Link } from 'react-router-dom';

export default function NotFound() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
            <div className="text-center">
                <p className="text-8xl font-bold text-slate-200 dark:text-slate-800">404</p>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-4 mb-2">Page not found</h1>
                <p className="text-slate-500 dark:text-slate-400 mb-6">
                    The page you're looking for doesn't exist.
                </p>
                <Link to="/dashboard" className="btn-primary inline-block">
                    Go to Dashboard
                </Link>
            </div>
        </div>
    );
}
