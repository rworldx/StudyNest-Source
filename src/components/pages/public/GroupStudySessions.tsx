import React from 'react';
import PublicPageLayout from '../../common/PublicPageLayout';
import { Link } from 'react-router-dom';

const GroupStudySessions: React.FC = () => {
    const sections = [
        {
            title: "Why Scheduled Sessions Work",
            content: "Commitment is the key to consistency. By scheduling your study sessions in advance, you create a psychological contract with yourself and your partners. This simple act of planning reduces procrastination and ensures that your study time is treated with the same importance as a class or a job."
        },
        {
            title: "How to Create a Session",
            content: "Creating a session on StudyNest is quick and easy. Choose a subject, select a time that fits your availability, and set a specific goal for the session. You can then invite your existing partners or leave the session open for new students with similar academic interests to join."
        },
        {
            title: "Public vs Partner-Only Sessions",
            content: "Flexibility is built into our scheduling tool. Host private 'Partner-Only' sessions for focused work with your core group, or create 'Public Nest' sessions to meet new people and help others who are working on the same difficult topics. You control the privacy and the environment."
        },
        {
            title: "Time and Topic Planning",
            content: "StudyNest allows you to categorize your sessions by topic (e.g., 'Linear Algebra Review' or 'Essay Brainstorming'). This makes it easy for other students to find and join sessions that match their current academic needs, creating a highly relevant and productive collaborative environment."
        },
        {
            title: "How Students Stay Consistent",
            content: "Consistency is hard, but StudyNest makes it easier through automated reminders and shared accountability. When you join a session, you're not just studying for yourself; you're showing up for your partners. This sense of shared responsibility is what keeps our most successful students coming back every day."
        }
    ];

    const faqs = [
        {
            question: "Can I schedule sessions in different time zones?",
            answer: "Yes! StudyNest automatically handles time zone conversions, so you can easily collaborate with study partners from across the globe without any confusion."
        },
        {
            question: "How many people can join a group session?",
            answer: "While you can keep sessions private for 1-on-1 work, group sessions are typically optimized for 3 to 10 participants to ensure everyone can contribute effectively."
        },
        {
            question: "Do I get a reminder before a session starts?",
            answer: "Absolutely. We'll send you a notification before your session begins so you have time to grab your notes and find a quiet space to focus."
        }
    ];

    return (
        <PublicPageLayout
            seoTitle="Group Study Sessions and Scheduling"
            seoDescription="Create and join group study sessions, schedule them by time and topic, and study with better organization and accountability using StudyNest."
            canonicalUrl="https://studynest.dev/group-study-sessions"
            h1="Group Study Sessions and Scheduling"
            intro="Plan your academic success. Schedule group study sessions, set specific goals, and stay consistent with shared accountability and professional-grade collaboration tools."
            sections={sections}
            faqs={faqs}
        >
            <section className="bg-white dark:bg-brown-900 py-12 border-t border-brown-100 dark:border-brown-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <p className="text-brown-500 mb-6">Discover more from StudyNest:</p>
                    <div className="flex flex-wrap justify-center gap-4">
                        <Link to="/study-partner-matching" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">Partner Matching</Link>
                        <Link to="/online-study-rooms" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">Online Study Rooms</Link>
                    </div>
                </div>
            </section>
        </PublicPageLayout>
    );
};

export default GroupStudySessions;
