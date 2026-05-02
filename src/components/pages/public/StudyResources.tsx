import React from 'react';
import PublicPageLayout from '../../common/PublicPageLayout';
import { Link } from 'react-router-dom';

const StudyResources: React.FC = () => {
    const sections = [
        {
            title: "Featured Study Guides",
            content: (
                <div className="space-y-4">
                    <p>Our featured study guides are designed to help you master the most common challenges students face. From mastering difficult subjects like Calculus and Chemistry to improving your overall academic organization, these resources are built for real results.</p>
                    <ul className="list-disc pl-6 space-y-2">
                        <li>The Ultimate Guide to Peer Collaboration</li>
                        <li>Mastering the Pomodoro Technique for Long Study Sessions</li>
                        <li>How to Create a Winning Study Group Charter</li>
                    </ul>
                </div>
            )
        },
        {
            title: "Study Partner Advice",
            content: "Finding the right study partner is only half the battle. Our advice section covers everything from how to set clear expectations to resolving common group study conflicts. Learn the psychological principles of social learning and how to leverage them for better academic outcomes."
        },
        {
            title: "Productivity and Focus Tips",
            content: "Focus is a finite resource. Discover proven strategies for managing your academic time, reducing distractions, and maintaining peak performance during exam season. We cover everything from digital detoxing to the science of active recall and spaced repetition."
        },
        {
            title: "AI Study Help Guides",
            content: "Learn how to use AI tools effectively to support your learning without relying on them as a shortcut. Our guides show you how to prompt for explanations, generate study materials from your notes, and use AI as a 24/7 academic tutor during your StudyNest sessions."
        },
        {
            title: "Session Planning Tips",
            content: "Every minute counts. Learn how to plan and run effective study sessions, from setting a clear agenda to conducting 'status checks' with your partners. Good planning transforms a decent study session into a high-impact academic breakthrough."
        }
    ];

    const faqs = [
        {
            question: "Are these resources free?",
            answer: "Yes! All StudyNest resources, guides, and tips are free for the student community to use and share."
        },
        {
            question: "Can I contribute a resource or guide?",
            answer: "We love hearing from students! If you have a specific study strategy or guide that has worked for you, reach out to our team at support@studynest.dev to discuss a feature."
        },
        {
            question: "How often are new resources added?",
            answer: "We add new study guides, productivity tips, and academic resources every month to ensure you always have the latest strategies at your fingertips."
        }
    ];

    return (
        <PublicPageLayout
            seoTitle="Study Resources and Study Tips for Students"
            seoDescription="Explore study resources, productivity tips, partner-study advice, and guides for better focus, planning, and academic collaboration."
            canonicalUrl="https://studynest.dev/resources"
            h1="Study Resources and Study Tips for Students"
            intro="Your hub for smarter learning. Discover the strategies, guides, and resources you need to master your subjects and excel in your academic journey."
            sections={sections}
            faqs={faqs}
        >
            <section className="bg-white dark:bg-brown-900 py-20 border-t border-brown-100 dark:border-brown-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <h2 className="text-3xl font-bold text-brown-900 dark:text-white mb-12 text-center">Ready to Apply These Strategies?</h2>
                    <div className="grid md:grid-cols-3 gap-8 text-center text-lg">
                        <Link to="/study-partner-matching" className="p-8 rounded-3xl bg-brown-50 dark:bg-brown-800/50 hover:bg-brown-100 dark:hover:bg-brown-800 transition-all border border-brown-100 dark:border-brown-800 shadow-sm">
                            Find a Partner
                        </Link>
                        <Link to="/online-study-rooms" className="p-8 rounded-3xl bg-brown-50 dark:bg-brown-800/50 hover:bg-brown-100 dark:hover:bg-brown-800 transition-all border border-brown-100 dark:border-brown-800 shadow-sm">
                            Join a Room
                        </Link>
                        <Link to="/ai-study-assistant" className="p-8 rounded-3xl bg-brown-50 dark:bg-brown-800/50 hover:bg-brown-100 dark:hover:bg-brown-800 transition-all border border-brown-100 dark:border-brown-800 shadow-sm">
                            Use AI Help
                        </Link>
                    </div>
                </div>
            </section>
        </PublicPageLayout>
    );
};

export default StudyResources;
