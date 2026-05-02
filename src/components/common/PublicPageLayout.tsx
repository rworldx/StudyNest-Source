import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext.context';
import Icon from '../ui/Icon';
import SEO from './SEO';

interface Section {
    title: string;
    content: string | React.ReactNode;
}

interface FAQ {
    question: string;
    answer: string;
}

interface PublicPageLayoutProps {
    seoTitle: string;
    seoDescription: string;
    canonicalUrl: string;
    h1: string;
    intro: string;
    sections: Section[];
    faqs: FAQ[];
    children?: React.ReactNode;
}

const PublicPageLayout: React.FC<PublicPageLayoutProps> = ({
    seoTitle,
    seoDescription,
    canonicalUrl,
    h1,
    intro,
    sections,
    faqs,
    children
}) => {
    const { user } = useAuth();
    const { isDark } = useTheme();
    const [menuOpen, setMenuOpen] = useState(false);

    // Lock body scroll when mobile menu is open
    useEffect(() => {
        if (menuOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
    }, [menuOpen]);

    const footerLinks = [
        { name: 'How it Works', href: '/how-it-works' },
        { name: 'Partner Matching', href: '/study-partner-matching' },
        { name: 'Study Rooms', href: '/online-study-rooms' },
        { name: 'AI Assistant', href: '/ai-study-assistant' },
        { name: 'Group Sessions', href: '/group-study-sessions' },
        { name: 'For Students', href: '/university-students' },
    ];

    return (
        <div className="min-h-screen flex flex-col bg-white dark:bg-brown-900 overflow-x-hidden">
            <SEO
                title={seoTitle}
                description={seoDescription}
                canonical={canonicalUrl}
            />

            {/* Header */}
            <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 dark:bg-brown-900/80 backdrop-blur-md border-b border-brown-100 dark:border-brown-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-16">
                        <Link to="/" className="flex items-center space-x-2">
                            <img src={isDark ? "/logo-dark.png" : "/logo.png"} alt="Logo" className="h-8 w-8" />
                            <span className="text-xl font-bold text-brown-900 dark:text-white">StudyNest</span>
                        </Link>

                        <nav className="hidden md:flex items-center space-x-8">
                            {/* Nav links removed as per request */}
                            {!user ? (
                                <>
                                    <Link to="/login" className="text-brown-600 dark:text-brown-300 hover:text-brown-900 dark:hover:text-white font-medium">Log In</Link>
                                    <Link to="/signup" className="bg-gradient-brown text-white px-5 py-2 rounded-xl font-semibold hover:opacity-90 transition-all">Sign Up</Link>
                                </>
                            ) : (
                                <Link to="/dashboard" className="bg-gradient-brown text-white px-5 py-2 rounded-xl font-semibold hover:opacity-90 transition-all">Dashboard</Link>
                            )}
                        </nav>

                        <button onClick={() => setMenuOpen(!menuOpen)} className="md:hidden p-2 text-brown-600 dark:text-brown-300">
                            <Icon name={menuOpen ? "x" : "bars"} className="h-6 w-6" />
                        </button>
                    </div>
                </div>
            </header>

            {/* Mobile Menu */}
            {menuOpen && (
                <div className="fixed inset-0 z-40 bg-white dark:bg-brown-900 pt-20 px-4">
                    <nav className="flex flex-col space-y-4">
                        {footerLinks.map(link => (
                            <Link key={link.href} to={link.href} onClick={() => setMenuOpen(false)} className="text-xl font-semibold text-brown-900 dark:text-white">{link.name}</Link>
                        ))}
                        <div className="pt-4 border-t border-brown-100 dark:border-brown-800 flex flex-col space-y-4">
                            <Link to="/login" onClick={() => setMenuOpen(false)} className="text-lg font-medium text-brown-600 dark:text-brown-300">Log In</Link>
                            <Link to="/signup" onClick={() => setMenuOpen(false)} className="bg-gradient-brown text-white text-center py-3 rounded-xl font-bold">Sign Up Free</Link>
                        </div>
                    </nav>
                </div>
            )}

            {/* Main Content */}
            <main className="flex-grow pt-24 pb-20">
                {/* Hero */}
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-20 text-center">
                    <h1 className="text-4xl md:text-6xl font-extrabold text-brown-900 dark:text-white mb-6 leading-tight">
                        {h1}
                    </h1>
                    <p className="text-xl text-brown-600 dark:text-brown-300 max-w-3xl mx-auto leading-relaxed">
                        {intro}
                    </p>
                    <div className="mt-10">
                        <Link to="/signup" className="bg-gradient-brown text-white px-8 py-4 rounded-2xl text-lg font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105 inline-block">
                            Get Started for Free
                        </Link>
                    </div>
                </section>

                {/* Content Sections */}
                {sections.map((section, index) => (
                    <section key={index} className={`py-20 ${index % 2 === 1 ? 'bg-brown-50/50 dark:bg-brown-800/30' : ''}`}>
                        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div className="flex flex-col md:flex-row items-center gap-12">
                                <div className={`w-full md:w-1/2 ${index % 2 === 1 ? 'md:order-2' : ''}`}>
                                    <h2 className="text-3xl font-bold text-brown-900 dark:text-white mb-6">
                                        {section.title}
                                    </h2>
                                    <div className="text-lg text-brown-600 dark:text-brown-300 leading-relaxed space-y-4">
                                        {typeof section.content === 'string' ? <p>{section.content}</p> : section.content}
                                    </div>
                                </div>
                                <div className={`w-full md:w-1/2 bg-gradient-brown/10 dark:bg-brown-700 rounded-3xl aspect-video flex items-center justify-center ${index % 2 === 1 ? 'md:order-1' : ''}`}>
                                    <Icon name="sparkles" className="h-16 w-16 text-brown-400 opacity-50" />
                                </div>
                            </div>
                        </div>
                    </section>
                ))}

                {children}

                {/* FAQ Section */}
                <section className="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                    <h2 className="text-3xl font-bold text-brown-900 dark:text-white mb-12 text-center">Frequently Asked Questions</h2>
                    <div className="space-y-6">
                        {faqs.map((faq, index) => (
                            <div key={index} className="p-6 rounded-2xl border border-brown-100 dark:border-brown-800 bg-white dark:bg-brown-800/50">
                                <h3 className="text-xl font-bold text-brown-900 dark:text-white mb-3">{faq.question}</h3>
                                <p className="text-brown-600 dark:text-brown-300">{faq.answer}</p>
                            </div>
                        ))}
                    </div>
                </section>

                {/* CTA Section */}
                <section className="py-20 px-4 sm:px-6 lg:px-8 text-center bg-gradient-brown rounded-[3rem] mx-4 sm:mx-8 lg:mx-auto max-w-7xl mb-20 text-white shadow-2xl">
                    <h2 className="text-3xl md:text-5xl font-bold mb-6">Ready to Study Smarter?</h2>
                    <p className="text-xl text-brown-100 mb-10 max-w-2xl mx-auto">
                        Join thousands of students who have found their perfect study partner and improved their academic performance with StudyNest.
                    </p>
                    <Link to="/signup" className="bg-white text-brown-900 px-10 py-4 rounded-2xl text-xl font-bold shadow-lg hover:bg-brown-50 transition-all transform hover:scale-105 inline-block">
                        Create Your Free Account
                    </Link>
                </section>
            </main>

            {/* Footer */}
            <footer className="bg-brown-900 dark:bg-brown-950 text-white pt-20 pb-10 px-4 sm:px-6 lg:px-8 border-t border-white/5">
                <div className="max-w-7xl mx-auto">
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-12 mb-16">
                        <div className="col-span-2 lg:col-span-2">
                            <Link to="/" className="flex items-center space-x-2 mb-6">
                                <img src="/logo-dark.png" alt="Logo" className="h-10 w-10 brightness-110" />
                                <span className="text-2xl font-bold">StudyNest</span>
                            </Link>
                            <p className="text-brown-300 text-lg mb-8 max-w-md">
                                The AI-powered collaborative study platform designed to connect students with the right partners, tools, and resources.
                            </p>
                        </div>
                        <div>
                            <h4 className="font-bold text-lg mb-6">Platform</h4>
                            <ul className="space-y-4 text-brown-400">
                                <li><Link to="/features" className="hover:text-white">Features</Link></li>
                                <li><Link to="/how-it-works" className="hover:text-white">How it Works</Link></li>
                                <li><Link to="/university-students" className="hover:text-white">For Students</Link></li>
                            </ul>
                        </div>
                        <div>
                            <h4 className="font-bold text-lg mb-6">Features</h4>
                            <ul className="space-y-4 text-brown-400">
                                <li><Link to="/study-partner-matching" className="hover:text-white">Partner Matching</Link></li>
                                <li><Link to="/online-study-rooms" className="hover:text-white">Study Rooms</Link></li>
                                <li><Link to="/ai-study-assistant" className="hover:text-white">AI Assistant</Link></li>
                                <li><Link to="/group-study-sessions" className="hover:text-white">Group Sessions</Link></li>
                            </ul>
                        </div>
                        <div>
                            <h4 className="font-bold text-lg mb-6">Support</h4>
                            <ul className="space-y-4 text-brown-400">
                                <li><Link to="/resources" className="hover:text-white">Resources</Link></li>
                                <li><Link to="/privacy" className="hover:text-white">Privacy Policy</Link></li>
                                <li><Link to="/terms" className="hover:text-white">Terms of Service</Link></li>
                            </ul>
                        </div>
                    </div>
                    <div className="pt-10 border-t border-white/5 flex flex-col md:flex-row justify-between items-center text-brown-500 text-sm">
                        <p>&copy; {new Date().getFullYear()} StudyNest. All rights reserved.</p>
                        <div className="flex space-x-6 mt-4 md:mt-0">
                            <a href="#" className="hover:text-white">Twitter</a>
                            <a href="#" className="hover:text-white">LinkedIn</a>
                            <a href="#" className="hover:text-white">GitHub</a>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default PublicPageLayout;
