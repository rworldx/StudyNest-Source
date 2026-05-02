import React from 'react';
import PublicPageLayout from '../../common/PublicPageLayout';
import { Link } from 'react-router-dom';

const UniversityStudents: React.FC = () => {
    const sections = [
        {
            title: "Problems University Students Face",
            content: "University life is rewarding but challenging. From overwhelming course loads to the isolation of large lecture halls, many students struggle to find a consistent support system. Research shows that peer collaboration is one of the single most effective ways to improve grades and reduce stress, yet many students don't know where to start."
        },
        {
            title: "How StudyNest Helps University Students",
            content: "StudyNest bridges the gap between individual struggle and shared success. We provide a platform specifically designed for the university environment, allowing you to connect with classmates across your entire institution. Whether you need help with a specific course or a long-term study group, StudyNest makes it happen."
        },
        {
            title: "Matching by Subjects and Preferences",
            content: "Every student has a different learning style. Some prefer the quiet focus of a library, while others need the energy of a collaborative discussion. StudyNest allows you to filter and match with partners based on specific courses, study habits, and academic goals, ensuring your study time is as effective as possible."
        },
        {
            title: "Collaboration and Accountability",
            content: "Consistency is the difference between passing and excelling. Our scheduled study sessions and virtual study rooms create a natural sense of accountability. When you know your study partners are waiting for you in a 'Group Nest', you're much more likely to show up and stay focused."
        },
        {
            title: "Why StudyNest Fits Campus Life",
            content: "Designed to be flexible and mobile-friendly, StudyNest fits perfectly into the busy schedule of a university student. Use it between classes, during late-night library sessions, or while working from home. It's the academic companion that scales with your needs throughout your entire degree."
        }
    ];

    const faqs = [
        {
            question: "Can I find students from my specific university?",
            answer: "Yes! While StudyNest is a global platform, it's designed to help you find and connect with students at your own institution for the most relevant collaboration."
        },
        {
            question: "Is StudyNest only for certain majors?",
            answer: "No. From STEM and medicine to the humanities and arts, StudyNest is used by students across all academic disciplines."
        },
        {
            question: "Is my university data safe?",
            answer: "We take your privacy and security seriously. StudyNest is a secure platform where you control what information you share with other students."
        }
    ];

    return (
        <PublicPageLayout
            seoTitle="StudyNest for University Students"
            seoDescription="StudyNest helps university students find study partners, join study sessions, stay accountable, and collaborate more effectively on campus."
            canonicalUrl="https://studynest.dev/university-students"
            h1="StudyNest for University Students"
            intro="Navigate university life more successfully. Find compatible study partners, join productive sessions, and improve your academic performance with peer collaboration."
            sections={sections}
            faqs={faqs}
        >
            <section className="bg-white dark:bg-brown-900 py-12 border-t border-brown-100 dark:border-brown-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <p className="text-brown-500 mb-6">Explore the StudyNest platform:</p>
                    <div className="flex flex-wrap justify-center gap-4">
                        <Link to="/features" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">Platform Features</Link>
                        <Link to="/how-it-works" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">How it Works</Link>
                    </div>
                </div>
            </section>
        </PublicPageLayout>
    );
};

export default UniversityStudents;
