import React, { useState, useEffect } from 'react';

interface DataRegionProps {
    isLoading: boolean;
    hasData: boolean;
    error?: string | null | object;
    skeleton: React.ReactNode;
    empty: React.ReactNode;
    children: React.ReactNode;
    delayMs?: number;
    className?: string;
}

export const DataRegion: React.FC<DataRegionProps> = ({
    isLoading,
    hasData,
    error,
    skeleton,
    empty,
    children,
    delayMs = 150,
    className = ''
}) => {
    const [showSkeleton, setShowSkeleton] = useState(false);

    useEffect(() => {
        let timeoutId: ReturnType<typeof setTimeout>;

        if (isLoading && !hasData) {
            // Delay showing skeleton to prevent flicker on very fast networks
            timeoutId = setTimeout(() => {
                setShowSkeleton(true);
            }, delayMs);
        } else {
            setShowSkeleton(false);
        }

        return () => {
            if (timeoutId) clearTimeout(timeoutId);
        };
    }, [isLoading, hasData, delayMs]);

    const wrap = (content: React.ReactNode) => (
        <div className={`data-region-wrapper w-full ${className}`.trim()}>
            {content}
        </div>
    );

    if (error && !hasData) {
        return wrap(
            <div className="p-6 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/30 text-center animate-in fade-in">
                <p className="font-semibold text-lg mb-1">Failed to load</p>
                <p className="text-sm opacity-80">
                    {typeof error === 'string' ? error : 'An unexpected error occurred while fetching data.'}
                </p>
            </div>
        );
    }

    if (showSkeleton) {
        return wrap(<div className="animate-in fade-in duration-300">{skeleton}</div>);
    }

    if (hasData) {
        return wrap(
            <div className="animate-in fade-in duration-300">
                {children}
                {/* If loading in background (hasData is true), we could show a micro-spinner here if desired */}
            </div>
        );
    }

    if (!isLoading && !hasData && !error) {
        return wrap(<div className="animate-in fade-in duration-300">{empty}</div>);
    }

    // During the delayMs, render nothing (or a subtle micro spinner if you prefer).
    return wrap(<div className="min-h-[100px]" />);
};

export default DataRegion;
