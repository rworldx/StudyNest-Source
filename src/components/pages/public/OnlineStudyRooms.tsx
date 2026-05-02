import React from 'react';
import PublicPageLayout from '../../common/PublicPageLayout';
import { Link } from 'react-router-dom';

const OnlineStudyRooms: React.FC = () => {
    const sections = [
        {
            title: "What Online Study Rooms Are",
            content: "Online study rooms are digital spaces designed to replicate the collaborative and focused atmosphere of a library or campus study hall. Unlike generic video calls, StudyNest study rooms are optimized for productivity, featuring shared tools and structured sessions to help you and your partners stay on track."
        },
        {
            title: "Benefits for Focus and Collaboration",
            content: "Studying in a shared space, even virtually, creates a natural accountability that's hard to find alone. Our rooms provide the perfect balance of interaction and concentration, allowing for quick questions when needed while encouraging deep work through 'mute-by-default' and focused Pomodoro timers."
        },
        {
            title: "Private and Shared Study Spaces",
            content: "Choose from a range of room types. Join a large 'Public Library' room to study alongside dozens of other students, or create a private 'Group Nest' for your project team or specific study partners. You have the flexibility to control who joins and how you interact."
        },
        {
            title: "Live Interaction Tools",
            content: "Every StudyNest room comes equipped with integrated chat, shared whiteboards, and a collaborative note-taking area. These tools ensure that when you need to explain a concept or brainstorm an idea, you have the right medium to do so clearly and effectively."
        },
        {
            title: "Best Use Cases for Study Rooms",
            content: "StudyNest rooms are perfect for everything from intense final exam preparation and group project meetings to consistent daily homework sessions. They provide a structured environment that turns individual struggle into shared progress, making academic challenges much more manageable."
        }
    ];

    const faqs = [
        {
            question: "Are study rooms open 24/7?",
            answer: "Yes! There's always a public study room open for those late-night sessions or early-morning reviews, and you can create your own private room at any time."
        },
        {
            question: "Can I use my camera and microphone?",
            answer: "Absolutely. You have full control over your media. Use video for collaborative group meetings or stay on audio-only for more relaxed focus sessions."
        },
        {
            question: "Is there a limit to how many people can join a room?",
            answer: "Public rooms can host dozens of students, while private rooms are typically optimized for groups of 2 to 10 for better collaboration."
        }
    ];

    return (
        <PublicPageLayout
            seoTitle="Online Study Rooms for Students"
            seoDescription="Join online study rooms with classmates and partners, collaborate in real time, and stay focused with shared virtual study spaces built for students."
            canonicalUrl="https://studynest.dev/online-study-rooms"
            h1="Online Study Rooms for Students"
            intro="Collaborate, focus, and study together in real-time. Our virtual study rooms provide the accountability and tools you need for productive collaborative work."
            sections={sections}
            faqs={faqs}
        >
            <section className="bg-white dark:bg-brown-900 py-12 border-t border-brown-100 dark:border-brown-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <p className="text-brown-500 mb-6">Learn more about our collaborative tools:</p>
                    <div className="flex flex-wrap justify-center gap-4">
                        <Link to="/group-study-sessions" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">Group Sessions</Link>
                        <Link to="/study-partner-matching" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">Partner Matching</Link>
                    </div>
                </div>
            </section>
        </PublicPageLayout>
    );
};

export default OnlineStudyRooms;
