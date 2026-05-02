import React from 'react';
import PublicPageLayout from '../../common/PublicPageLayout';
import { Link } from 'react-router-dom';

const HowItWorks: React.FC = () => {
    const sections = [
        {
            title: "Create Your Profile",
            content: "Your journey starts with a simple setup. Tell us about your major, the subjects you're currently tackling, and your preferred study style. Whether you're a night owl or an early bird, a visual learner or a text-based studier, your profile helps us find the students who will actually help you succeed."
        },
        {
            title: "Get Matched with Study Partners",
            content: "Once your profile is ready, our intelligent matching engine goes to work. We'll suggest compatible study partners based on shared courses, academic goals, and availability. You can browse matches, see their study preferences, and start a conversation with just one click."
        },
        {
            title: "Join or Schedule Sessions",
            content: "Ready to study? You can join an ongoing public study room for instant accountability or schedule a private session with your new partners. Our scheduling tool handles the time zones and sends reminders, so you can focus on the material, not the logistics."
        },
        {
            title: "Use AI Tools and Notes",
            content: "During your sessions, you're never alone with a difficult problem. Use our AI study assistant for rapid explanations and leverage the integrated note-taking tools to capture key insights. Everything is built into one seamless experience designed for academic collaboration."
        },
        {
            title: "Stay Consistent and Accountable",
            content: "The real power of StudyNest is in the habit. Track your study sessions, celebrate your progress with your partners, and stay consistent throughout the semester. By turning individual effort into a shared team experience, you'll find yourself studying more effectively and enjoying it more."
        }
    ];

    const faqs = [
        {
            question: "Is it easy to use StudyNest?",
            answer: "Absolutely. We've designed StudyNest with a clean, intuitive interface that lets you focus on your work without being distracted by complex setup or unnecessary features."
        },
        {
            question: "Can I use StudyNest on my mobile device?",
            answer: "Yes, our platform is fully responsive and works beautifully on phones and tablets, allowing you to study and stay connected with your partners on the go."
        },
        {
            question: "Do I need a university email to join?",
            answer: "While we recommend using your university email to better connect with classmates, StudyNest is open to all students who want to improve their collaborative study habits."
        }
    ];

    return (
        <PublicPageLayout
            seoTitle="How StudyNest Works"
            seoDescription="Learn how StudyNest works: create your profile, match with compatible study partners, join study sessions, use AI study help, and stay accountable."
            canonicalUrl="https://studynest.dev/how-it-works"
            h1="How StudyNest Works"
            intro="Your roadmap to academic success. From profile setup to productive collaborative sessions, discover how StudyNest transforms the way you learn and connect."
            sections={sections}
            faqs={faqs}
        >
            <section className="bg-white dark:bg-brown-900 py-12 border-t border-brown-100 dark:border-brown-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <p className="text-brown-500 mb-6">Ready to see it in action?</p>
                    <div className="flex flex-wrap justify-center gap-4">
                        <Link to="/signup" className="bg-gradient-brown text-white px-6 py-3 rounded-xl font-bold hover:opacity-90 transition-all">Start Your Journey</Link>
                        <Link to="/features" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white font-medium self-center">Explore Features</Link>
                    </div>
                </div>
            </section>
        </PublicPageLayout>
    );
};

export default HowItWorks;
