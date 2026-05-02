import { useNavigate } from 'react-router-dom';
import { isChunkLoadError } from '../../utils/errors';

interface Props {
    error: Error;
    resetErrorBoundary: () => void;
}

export default function ErrorFallback({ error, resetErrorBoundary }: Props) {
    const navigate = useNavigate();
    const isChunk = isChunkLoadError(error);

    const title = isChunk ? 'Page failed to load' : 'Something went wrong';
    const message = isChunk
        ? "We couldn't load this page. Please refresh and try again."
        : "We couldn't complete your request right now. Your data is safe.";

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
            <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 text-center">
                {/* Illustration */}
                <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center">
                    <span className="text-4xl" role="img" aria-label="Error">⚠️</span>
                </div>

                <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
                    {title}
                </h1>
                <p className="text-gray-500 dark:text-gray-400 mb-8 leading-relaxed">
                    {message}
                </p>

                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <button
                        onClick={() => window.location.reload()}
                        className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-brown-500 to-brown-600 text-white font-semibold hover:opacity-90 transition"
                    >
                        Refresh Page
                    </button>
                    <button
                        onClick={() => {
                            resetErrorBoundary();
                            navigate('/');
                        }}
                        className="px-6 py-2.5 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-semibold hover:bg-gray-50 dark:hover:bg-gray-700 transition"
                    >
                        Go to Home
                    </button>
                </div>
            </div>
        </div>
    );
}
