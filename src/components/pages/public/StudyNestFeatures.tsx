import React from 'react';
import PublicPageLayout from '../../common/PublicPageLayout';
import { Link } from 'react-router-dom';

const StudyNestFeatures: React.FC = () => {
    const sections = [
        {
            title: "Explore StudyNest Features",
            content: "StudyNest is more than just a collaboration tool; it's a comprehensive ecosystem designed for modern academic life. We've built every feature from the ground up to address the specific challenges students face, from finding reliable partners to maintaining focus during long study sessions."
        },
        {
            title: "AI Study Partner Matching",
            content: "Stop guessing and start matching. Our proprietary engine analyzes subject expertise, study habits, and availability to connect you with the most compatible partners. It's like a scientific approach to finding your best academic allies, ensuring every match is a productive one."
        },
        {
            title: "Interactive Study Rooms and Sessions",
            content: "Experience the power of shared focus. Join or create virtual study rooms equipped with real-time collaboration tools. Whether you're working on a group presentation or studying for a shared midterm, our rooms provide the accountability and structure you need to succeed."
        },
        {
            title: "Messaging, Notes, and Academic Support",
            content: "Capture every insight. StudyNest integrates seamless messaging so you can discuss topics instantly, along with collaborative note-taking and file sharing. Everything you need is in one place, reducing the friction of switching between multiple apps and keeping you in the flow."
        },
        {
            title: "Why Students Choose StudyNest",
            content: "Thousands of students use StudyNest because it's built by students, for students. We prioritize what actually matters: real connections, usable tools, and a distraction-free environment. Discover why StudyNest is the preferred platform for those who want to take their academic performance to the next level."
        }
    ];

    const faqs = [
        {
            question: "What makes StudyNest different from Discord or Zoom?",
            answer: "StudyNest is built specifically for academic collaboration. While other tools are for general communication, we include student-focused features like subject-based matching, integrated AI study help, and structured session scheduling."
        },
        {
            question: "Are there any hidden costs?",
            answer: "No. All the core features of StudyNest, including matching, study rooms, and the AI assistant, are free for students to use."
        },
        {
            question: "Can I use StudyNest with students from other universities?",
            answer: "Yes! While you can choose to study only with people from your own campus, StudyNest also allows you to find partners studying the same subject across a global network of students."
        }
    ];

    return (
        <PublicPageLayout
            seoTitle="StudyNest Features"
            seoDescription="Explore StudyNest features including AI study partner matching, virtual study rooms, scheduled sessions, chat, notes, and AI study support tools for students."
            canonicalUrl="https://studynest.dev/features"
            h1="StudyNest Features"
            intro="Discover the tools built to transform your studying. From intelligent matching to real-time collaborative rooms and AI support, StudyNest has everything you need to study smarter."
            sections={sections}
            faqs={faqs}
        >
            <section className="bg-white dark:bg-brown-900 py-12 border-t border-brown-100 dark:border-brown-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <p className="text-brown-500 mb-6">See how these features come together:</p>
                    <div className="flex flex-wrap justify-center gap-4">
                        <Link to="/how-it-works" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">How it Works</Link>
                        <Link to="/resources" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">Study Resources</Link>
                    </div>
                </div>
            </section>
        </PublicPageLayout>
    );
};

export default StudyNestFeatures;
