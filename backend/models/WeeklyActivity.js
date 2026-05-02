const mongoose = require('mongoose');

const weeklyActivitySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  year: {
    type: Number,
    required: true,
    min: 2020,
    max: 3000
  },
  weekNumber: {
    type: Number,
    required: true,
    min: 1,
    max: 53
  },
  // Study minutes for each day of the week (Monday = 0, Sunday = 6)
  dailyStudyMinutes: {
    type: [Number],
    default: [0, 0, 0, 0, 0, 0, 0], // 7 days: [Mon, Tue, Wed, Thu, Fri, Sat, Sun]
    validate: {
      validator: function(arr) {
        return arr.length === 7 && arr.every(minutes => minutes >= 0 && minutes <= 1440); // 0-24 hours
      },
      message: 'Daily study minutes must be an array of 7 non-negative numbers (max 1440 minutes per day)'
    }
  },
  // Weekly totals
  totalStudyMinutes: {
    type: Number,
    default: 0,
    min: 0
  },
  totalSessions: {
    type: Number,
    default: 0,
    min: 0
  },
  // Streak information
  streakDays: {
    type: Number,
    default: 0,
    min: 0
  },
  // Goals
  weeklyGoalMinutes: {
    type: Number,
    default: 0,
    min: 0
  },
  goalAchieved: {
    type: Boolean,
    default: false
  },
  // Detailed session breakdown
  sessions: [{
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session'
    },
    date: {
      type: Date,
      required: true
    },
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0,
      max: 6 // 0 = Monday, 6 = Sunday
    },
    studyMinutes: {
      type: Number,
      required: true,
      min: 0
    },
    subject: {
      type: String,
      required: true
    }
  }]
}, {
  timestamps: true,
  toJSON: { 
    virtuals: true,
    transform: function(doc, ret) {
      delete ret.__v;
      return ret;
    }
  }
});

// Compound unique index to ensure one record per user per week
weeklyActivitySchema.index({ user: 1, year: 1, weekNumber: 1 }, { unique: true });

// Other useful indexes
weeklyActivitySchema.index({ user: 1, year: -1, weekNumber: -1 });
weeklyActivitySchema.index({ user: 1, createdAt: -1 });

// Virtual for week start date
weeklyActivitySchema.virtual('weekStartDate').get(function() {
  // Get the first day of the year
  const firstDayOfYear = new Date(this.year, 0, 1);
  
  // Calculate the week start (Monday)
  const weekStart = new Date(firstDayOfYear);
  weekStart.setDate(firstDayOfYear.getDate() + (this.weekNumber - 1) * 7);
  
  // Adjust to Monday if needed
  const dayOfWeek = weekStart.getDay(); // 0 = Sunday, 1 = Monday, ...
  const daysToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  weekStart.setDate(weekStart.getDate() + daysToMonday);
  
  return weekStart;
});

// Virtual for week end date
weeklyActivitySchema.virtual('weekEndDate').get(function() {
  const weekStart = this.weekStartDate;
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6); // Add 6 days to get Sunday
  return weekEnd;
});

// Virtual for daily averages
weeklyActivitySchema.virtual('dailyAverageMinutes').get(function() {
  const activeDays = this.dailyStudyMinutes.filter(minutes => minutes > 0).length;
  return activeDays > 0 ? Math.round(this.totalStudyMinutes / 7) : 0;
});

// Virtual for goal progress percentage
weeklyActivitySchema.virtual('goalProgress').get(function() {
  if (this.weeklyGoalMinutes === 0) return 0;
  return Math.min(Math.round((this.totalStudyMinutes / this.weeklyGoalMinutes) * 100), 100);
});

// Virtual for most productive day
weeklyActivitySchema.virtual('mostProductiveDay').get(function() {
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const maxMinutes = Math.max(...this.dailyStudyMinutes);
  const maxIndex = this.dailyStudyMinutes.indexOf(maxMinutes);
  return maxMinutes > 0 ? { day: days[maxIndex], minutes: maxMinutes } : null;
});

// Middleware to calculate totals before saving
weeklyActivitySchema.pre('save', function(next) {
  // Calculate total study minutes
  this.totalStudyMinutes = this.dailyStudyMinutes.reduce((sum, minutes) => sum + minutes, 0);
  
  // Calculate total sessions
  this.totalSessions = this.sessions.length;
  
  // Check if weekly goal is achieved
  this.goalAchieved = this.weeklyGoalMinutes > 0 && this.totalStudyMinutes >= this.weeklyGoalMinutes;
  
  // Calculate streak days (consecutive days with study activity)
  this.streakDays = this.calculateStreakDays();
  
  next();
});

// Method to calculate streak days
weeklyActivitySchema.methods.calculateStreakDays = function() {
  let streak = 0;
  let currentStreak = 0;
  
  for (let i = 0; i < this.dailyStudyMinutes.length; i++) {
    if (this.dailyStudyMinutes[i] > 0) {
      currentStreak++;
      streak = Math.max(streak, currentStreak);
    } else {
      currentStreak = 0;
    }
  }
  
  return streak;
};

// Method to add study session
weeklyActivitySchema.methods.addSession = function(sessionData) {
  const { sessionId, date, studyMinutes, subject } = sessionData;
  
  // Get day of week (0 = Monday, 6 = Sunday)
  const dayOfWeek = (date.getDay() + 6) % 7; // Convert Sunday=0 to Sunday=6
  
  // Add session to sessions array
  this.sessions.push({
    sessionId,
    date,
    dayOfWeek,
    studyMinutes,
    subject
  });
  
  // Update daily study minutes
  this.dailyStudyMinutes[dayOfWeek] += studyMinutes;
  
  return this.save();
};

// Method to update daily minutes directly
weeklyActivitySchema.methods.updateDailyMinutes = function(dayIndex, minutes) {
  if (dayIndex < 0 || dayIndex > 6) {
    throw new Error('Day index must be between 0 (Monday) and 6 (Sunday)');
  }
  
  if (minutes < 0 || minutes > 1440) {
    throw new Error('Minutes must be between 0 and 1440 (24 hours)');
  }
  
  this.dailyStudyMinutes[dayIndex] = minutes;
  return this.save();
};

// Method to set weekly goal
weeklyActivitySchema.methods.setWeeklyGoal = function(goalMinutes) {
  if (goalMinutes < 0) {
    throw new Error('Weekly goal must be non-negative');
  }
  
  this.weeklyGoalMinutes = goalMinutes;
  return this.save();
};

// Static method to get or create weekly activity
weeklyActivitySchema.statics.getOrCreateWeeklyActivity = async function(userId, date = new Date()) {
  const { year, weekNumber } = this.getYearAndWeek(date);
  
  let activity = await this.findOne({ user: userId, year, weekNumber });
  
  if (!activity) {
    activity = new this({
      user: userId,
      year,
      weekNumber,
      dailyStudyMinutes: [0, 0, 0, 0, 0, 0, 0]
    });
    await activity.save();
  }
  
  return activity;
};

// Static method to get current week activity
weeklyActivitySchema.statics.getCurrentWeekActivity = function(userId) {
  const now = new Date();
  return this.getOrCreateWeeklyActivity(userId, now);
};

// Static method to get user's recent weeks
weeklyActivitySchema.statics.getRecentWeeks = function(userId, weeksCount = 8) {
  return this.find({ user: userId })
    .sort({ year: -1, weekNumber: -1 })
    .limit(weeksCount);
};

// Static method to get year and week number from date
weeklyActivitySchema.statics.getYearAndWeek = function(date) {
  const target = new Date(date);
  
  // Set to nearest Thursday (this ensures we get the correct week)
  target.setDate(target.getDate() + 4 - (target.getDay() || 7));
  
  const year = target.getFullYear();
  const yearStart = new Date(year, 0, 1);
  
  // Calculate week number
  const weekNumber = Math.ceil((((target - yearStart) / 86400000) + 1) / 7);
  
  return { year, weekNumber };
};

// Static method to get weekly stats for user
weeklyActivitySchema.statics.getUserWeeklyStats = async function(userId, weeksCount = 12) {
  const activities = await this.find({ user: userId })
    .sort({ year: -1, weekNumber: -1 })
    .limit(weeksCount);
  
  if (activities.length === 0) {
    return {
      totalMinutes: 0,
      totalSessions: 0,
      averageMinutesPerWeek: 0,
      goalsAchieved: 0,
      longestStreak: 0,
      activities: []
    };
  }
  
  const totalMinutes = activities.reduce((sum, activity) => sum + activity.totalStudyMinutes, 0);
  const totalSessions = activities.reduce((sum, activity) => sum + activity.totalSessions, 0);
  const goalsAchieved = activities.filter(activity => activity.goalAchieved).length;
  const longestStreak = Math.max(...activities.map(activity => activity.streakDays));
  
  return {
    totalMinutes,
    totalSessions,
    averageMinutesPerWeek: Math.round(totalMinutes / activities.length),
    goalsAchieved,
    longestStreak,
    activities
  };
};

// Static method to update from session completion
weeklyActivitySchema.statics.updateFromSession = async function(userId, sessionData) {
  const { endTime, studyMinutes, subject, sessionId } = sessionData;
  const activity = await this.getOrCreateWeeklyActivity(userId, endTime);
  
  return activity.addSession({
    sessionId,
    date: endTime,
    studyMinutes,
    subject
  });
};

module.exports = mongoose.model('WeeklyActivity', weeklyActivitySchema);
