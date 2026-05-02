import React, { useState, useEffect } from 'react';
import DataRegion from '../../../common/DataRegion';

const WeeklyActivityChart = React.memo<{ t: (key: string) => string, isOwnProfile: boolean, minutesSatToFri: number[] | null }>(({ t, isOwnProfile, minutesSatToFri }) => {
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (!minutesSatToFri) {
      timer = setTimeout(() => setShowSkeleton(true), 150);
    } else {
      setShowSkeleton(false);
    }
    return () => clearTimeout(timer);
  }, [minutesSatToFri]);

  if (!isOwnProfile) return null;
  const days = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

  const minutesArray = minutesSatToFri || [0, 0, 0, 0, 0, 0, 0];
  const hoursData = minutesArray.map((m) => m / 60);
  const maxHours = Math.max(...hoursData, 1);
  const totalMinutes = minutesArray.reduce((a, b) => a + b, 0);
  const totalHoursInt = Math.floor(totalMinutes / 60);
  const avgHoursInt = Math.floor((totalMinutes / 7) / 60);
  const activeDays = minutesArray.filter((m) => m > 0).length;
  const isToday = (index: number) => { const js = new Date().getDay(); const satIdx = (js + 1) % 7; return index === satIdx; };

  return (
    <DataRegion
      isLoading={showSkeleton}
      hasData={!!minutesSatToFri}
      empty={<></>}
      skeleton={
        <div className="modern-weekly-chart backdrop-blur-md bg-white/60 dark:bg-black/10 rounded-2xl p-6 border border-brown-300/30 dark:border-white/20 mb-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="h-5 w-40 rounded-md bg-brown-200/60 dark:bg-white/10 animate-pulse" />
              <div className="h-3 w-24 rounded-md bg-brown-200/40 dark:bg-white/5 animate-pulse mt-2" />
            </div>
            <div className="h-6 w-16 rounded-full bg-brown-200/40 dark:bg-white/10 animate-pulse" />
          </div>
          <div className="flex items-end justify-between h-40 gap-3 mb-4">
            {[65, 40, 80, 25, 55, 90, 45].map((h, i) => (
              <div key={i} className="flex flex-col items-center flex-1">
                <div className="relative w-full h-32 flex items-end">
                  <div
                    className="w-full rounded-t-lg bg-brown-200/50 dark:bg-white/10 animate-pulse"
                    style={{ height: `${h}%`, animationDelay: `${i * 80}ms` }}
                  />
                </div>
                <div className="h-3 w-6 rounded bg-brown-200/40 dark:bg-white/10 animate-pulse mt-3" />
              </div>
            ))}
          </div>
          <div className="h-px bg-gradient-to-r from-transparent via-brown-300/40 dark:via-white/20 to-transparent mb-4" />
          <div className="grid grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="text-center p-3 rounded-xl bg-white/40 dark:bg-white/5">
                <div className="h-5 w-10 mx-auto rounded bg-brown-200/50 dark:bg-white/10 animate-pulse" />
                <div className="h-3 w-14 mx-auto rounded bg-brown-200/30 dark:bg-white/5 animate-pulse mt-1.5" />
              </div>
            ))}
          </div>
        </div>
      }
    >
      <div className="modern-weekly-chart backdrop-blur-md bg-white/60 dark:bg-black/10 rounded-2xl p-6 border border-brown-300/30 dark:border-white/20 mb-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold bg-gradient-to-r from-blue-500 to-purple-600 bg-clip-text text-transparent">{t('weekly.title')}</h3>
            <p className="text-sm text-brown-600 dark:text-white/70">{t('weekly.subTitle')}</p>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/50 dark:bg-white/10">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
            <span className="text-xs font-medium text-brown-800 dark:text-white">{t('weekly.live')}</span>
          </div>
        </div>

        <div className="relative">
          <div className="flex items-end justify-between h-40 gap-3 mb-4">
            {days.map((day, index) => {
              const minutes = minutesArray[index];
              const hours = hoursData[index];
              const heightPercent = (hours / maxHours) * 100;
              const formatMinutes = (m: number) => {
                if (m < 60) return `${m}m`;
                const hoursInt = Math.floor(m / 60);
                return `${hoursInt}h`;
              };
              return (
                <div key={day} className="flex flex-col items-center flex-1 group">
                  <div className="relative w-full h-32 flex items-end">
                    <div className={`w-full rounded-t-lg transition-all duration-700 ease-out cursor-pointer bg-gradient-to-t from-blue-500/60 to-blue-400/80 hover:from-blue-600/70 hover:to-blue-500/90 hover:scale-105 transform-gpu chart-bar ${hours > 0 ? 'shadow-lg shadow-blue-500/20' : ''}`}
                      style={{ height: `${Math.max(heightPercent, hours > 0 ? 8 : 0)}%`, animationDelay: `${index * 100}ms` }}>
                      {hours > 0 && <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12 animate-shimmer" />}
                    </div>
                    {((hours > 0 || minutes > 0)) && (
                      <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 px-2 py-1 bg-black/80 text-white text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        {formatMinutes(minutes)}
                      </div>
                    )}
                  </div>
                  <span className={`text-sm mt-3 font-medium transition-colors duration-300 ${isToday(index) ? 'text-blue-500 font-bold' : 'text-brown-700 dark:text-white/70'}`}>{day}</span>
                  <span className="text-xs text-brown-600 dark:text-white/60 mt-1">{formatMinutes(minutes)}</span>
                </div>
              );
            })}
          </div>
          <div className="h-px bg-gradient-to-r from-transparent via-brown-300/40 dark:via-white/20 to-transparent mb-4" />
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-3 rounded-xl bg-white/40 dark:bg-white/5"><div className="text-lg font-bold text-green-500 dark:text-green-400">{totalHoursInt}h</div><div className="text-xs text-brown-600 dark:text-white/70">{t('weekly.thisWeek')}</div></div>
            <div className="text-center p-3 rounded-xl bg-white/40 dark:bg-white/5"><div className="text-lg font-bold text-blue-500 dark:text-blue-400">{avgHoursInt}h</div><div className="text-xs text-brown-600 dark:text-white/70">{t('weekly.dailyAvg')}</div></div>
            <div className="text-center p-3 rounded-xl bg-white/40 dark:bg-white/5"><div className="text-lg font-bold text-purple-500 dark:text-purple-400">{activeDays}/7</div><div className="text-xs text-brown-600 dark:text-white/70">{t('weekly.activeDays')}</div></div>
          </div>
          {totalHoursInt >= 20 && (
            <div className="mt-4 p-3 rounded-xl bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-500/30">
              <div className="flex items-center gap-2"><span className="text-xl">🔥</span><span className="text-sm font-medium text-yellow-400">{t('weekly.badge')}</span></div>
            </div>
          )}
        </div>
      </div>
    </DataRegion>
  );
});

export default WeeklyActivityChart;
