import { useNavigate } from 'react-router-dom';
import SEO from '../common/SEO';

export default function NotFound() {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
            <SEO title="Page Not Found" />
            <div className="w-full max-w-md text-center">
                {/* Large 404 */}
                <p className="text-8xl font-black text-brown-200 dark:text-brown-800 select-none mb-4">
                    404
                </p>

                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-brown-50 dark:bg-brown-900/30 flex items-center justify-center">
                    <span className="text-3xl" role="img" aria-label="Not found">🔍</span>
                </div>

                <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
                    Page not found
                </h1>
                <p className="text-gray-500 dark:text-gray-400 mb-8 leading-relaxed">
                    The page you're looking for doesn't exist or has been moved.
                </p>

                <button
                    onClick={() => navigate('/')}
                    className="px-8 py-3 rounded-2xl bg-gradient-to-r from-brown-500 to-brown-600 text-white font-semibold hover:opacity-90 transition-all duration-200 transform hover:scale-105 shadow-md"
                >
                    Go to Home
                </button>
            </div>
        </div>
    );
}
