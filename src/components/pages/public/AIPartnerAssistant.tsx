import React from 'react';
import PublicPageLayout from '../../common/PublicPageLayout';
import { Link } from 'react-router-dom';

const AIPartnerAssistant: React.FC = () => {
    const sections = [
        {
            title: "What the AI Assistant Helps With",
            content: "The StudyNest AI assistant is designed to bridge the gap between struggling with a difficult concept and getting the help you need precisely when you need it. Whether it's complex mathematical formulas, historical context, or programming logic, our academic-focused AI is here to provide clarity and support."
        },
        {
            title: "Asking Academic Questions",
            content: "You can ask our AI study assistant anything from 'Explain the third law of thermodynamics' to 'How do I structure a literature review?'. It provides structured, easy-to-understand explanations and breaks down complex topics into digestible steps, which you can then discuss with your human study partners."
        },
        {
            title: "Support During Study Sessions",
            content: "During your study sessions or while working in a study room, the AI assistant is always available in the sidebar. This means you don't have to leave your flow to search the web or wait for a professor to respond. It acts as a 24/7 tutor, keeping your momentum high and your frustration low."
        },
        {
            title: "Faster Explanations and Revision",
            content: "StudyNest AI isn't just for answering questions; it's for deeper understanding. Use it to generate flashcards based on your notes, request practice problems, or summarize long lecture transcripts. It's a comprehensive revision tool that helps you learn faster and retain more."
        },
        {
            title: "When to Use AI vs Human Partners",
            content: "We believe in a hybrid approach. Use the AI for rapid explanations, checking facts, and initial brainstorming. Use your human study partners for debate, shared accountability, and complex collaborative projects. StudyNest creates a ecosystem where both tools work together to ensure your academic success."
        }
    ];

    const faqs = [
        {
            question: "Is the AI assistant better than a search engine?",
            answer: "While search engines give you a list of links, our AI study assistant gives you direct, academically-tailored explanations and helps you apply them specifically to your study materials."
        },
        {
            question: "Will the AI solve my homework for me?",
            answer: "Our AI is designed as a learning support tool. It focuses on explaining concepts and teaching you how to arrive at the answer, promoting long-term understanding rather than just giving shortcuts."
        },
        {
            question: "Is my data private when using the AI?",
            answer: "Yes. Your interactions with the AI assistant are private to your account and are not shared with other students unless you choose to share a specific AI response in a group session."
        }
    ];

    return (
        <PublicPageLayout
            seoTitle="AI Study Assistant for Students"
            seoDescription="Use the StudyNest AI study assistant to ask academic questions, get explanations, and support your study sessions with faster tutoring help."
            canonicalUrl="https://studynest.dev/ai-study-assistant"
            h1="AI Study Assistant for Students"
            intro="Get instant academic help without leaving your study session. Our AI study assistant provides clear explanations and learning support whenever you hit a roadblock."
            sections={sections}
            faqs={faqs}
        >
            <section className="bg-white dark:bg-brown-900 py-12 border-t border-brown-100 dark:border-brown-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <p className="text-brown-500 mb-6">Learn more about how StudyNest can help:</p>
                    <div className="flex flex-wrap justify-center gap-4">
                        <Link to="/study-partner-matching" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">Partner Matching</Link>
                        <Link to="/resources" className="text-brown-600 hover:text-brown-900 dark:text-brown-400 dark:hover:text-white underline">Study Resources</Link>
                    </div>
                </div>
            </section>
        </PublicPageLayout>
    );
};

export default AIPartnerAssistant;
