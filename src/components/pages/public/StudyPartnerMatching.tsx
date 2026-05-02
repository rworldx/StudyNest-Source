import React from 'react';
import PublicPageLayout from '../../common/PublicPageLayout';
import { Link } from 'react-router-dom';

const StudyPartnerMatching: React.FC = () => {
    const sections = [
        {
            title: "Why Finding the Right Study Partner Matters",
            content: "A study partner can double your focus and triple your motivation. But not all partners are a perfect fit. StudyNest understands that compatibility in study habits, subjects, and goals is the foundation for academic success. Finding someone who complements your learning style can transform a stressful exam season into a collaborative and manageable experience."
        },
        {
            title: "How StudyNest Matching Works",
            content: "Our intelligent matching system goes beyond simple friend requests. We analyze your academic profile, including your major, current courses, and specific study preferences. Whether you prefer quiet focused sessions or active discussions, StudyNest connects you with students who share those exact needs, ensuring every study session is productive."
        },
        {
            title: "What Factors Improve Compatibility?",
            content: "We look at several key metrics to ensure high-quality matches: 1) Subject Expertise: Are you both working on the same difficult chemistry problem? 2) Study Style: Do you prefer the Pomodoro technique or deep work for hours? 3) Goals: Are you cramming for tomorrow's quiz or building long-term understanding? By aligning these factors, we reduce friction and maximize results."
        },
        {
            title: "Private vs Public Profiles",
            content: "You have complete control over your visibility. Choose to be a 'Public Nest' to be discoverable by all students matching your criteria, or keep it private and only connect with people in your university or specific circles. Your safety and privacy are integrated into the core of the StudyNest experience."
        },
        {
            title: "How to Start Matching",
            content: "It's simple: Create your profile, list your subjects, and set your preferences. StudyNest will immediately suggest compatible partners. Reach out with a quick message, schedule a session, and start studying. No more searching through Facebook groups or Discord servers – your perfect study partner is just a click away."
        }
    ];

    const faqs = [
        {
            question: "Is StudyNest matching free?",
            answer: "Yes! Finding and matching with study partners is a core feature of StudyNest and is free for all students."
        },
        {
            question: "Can I find partners for any subject?",
            answer: "Absolutely. Since StudyNest is used by students across various universities, you can find partners for everything from introductory calculus to advanced graduate seminars."
        },
        {
            question: "What if I don't find a match immediately?",
            answer: "New students join StudyNest every day. You can also join public study rooms while waiting for the perfect 1-on-1 match."
        }
    ];

    return (
        <PublicPageLayout
            seoTitle="AI Study Partner Matching for Students"
            seoDescription="Discover how StudyNest helps students find compatible study partners using profile-based matching, shared subjects, study preferences, and availability."
            canonicalUrl="https://studynest.dev/study-partner-matching"
            h1="AI Study Partner Matching for Students"
            intro="Stop studying alone. StudyNest uses intelligent matching to connect you with the most compatible study partners based on your subjects, goals, and learning style."
            sections={sections}
            faqs={faqs}
        >
            <section className="bg-white dark:bg-brown-900 py-12 border-t border-brown-100 dark:border-brown-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <p className="text-brown-500 mb-6">Explore more features:</p>
                    <div className="flex flex-wrap justify-center gap-4">
                        <Link to="/online-study-rooms" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">Online Study Rooms</Link>
                        <Link to="/group-study-sessions" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">Group Sessions</Link>
                    </div>
                </div>
            </section>
        </PublicPageLayout>
    );
};

export default StudyPartnerMatching;
