import React, { useEffect } from 'react';

interface SEOProps {
    title?: string;
    description?: string;
    canonical?: string;
    ogType?: string;
    ogImage?: string;
    twitterCard?: string;
}

const SEO: React.FC<SEOProps> = ({
    title,
    description,
    canonical,
    ogType = 'website',
    ogImage = 'https://studynest.dev/logo.png',
    twitterCard = 'summary_large_image',
}) => {
    const siteName = 'StudyNest';
    const hasSiteName = title?.toLowerCase().includes(siteName.toLowerCase());
    const fullTitle = title ? (hasSiteName ? title : `${siteName} | ${title}`) : siteName;

    useEffect(() => {
        // Update Title
        document.title = fullTitle;

        // Update Meta Description
        const metaDescription = document.querySelector('meta[name="description"]');
        if (metaDescription) {
            metaDescription.setAttribute('content', description || '');
        }

        // Update OG Tags
        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute('content', fullTitle);

        const ogDesc = document.querySelector('meta[property="og:description"]');
        if (ogDesc) ogDesc.setAttribute('content', description || '');

        const ogT = document.querySelector('meta[property="og:type"]');
        if (ogT) ogT.setAttribute('content', ogType);

        const ogImg = document.querySelector('meta[property="og:image"]');
        if (ogImg) ogImg.setAttribute('content', ogImage);

        // Update Twitter Tags
        const twitterTitle = document.querySelector('meta[property="twitter:title"]');
        if (twitterTitle) twitterTitle.setAttribute('content', fullTitle);

        const twitterDesc = document.querySelector('meta[property="twitter:description"]');
        if (twitterDesc) twitterDesc.setAttribute('content', description || '');

        const twitterC = document.querySelector('meta[property="twitter:card"]');
        if (twitterC) twitterC.setAttribute('content', twitterCard);

        const twitterImg = document.querySelector('meta[property="twitter:image"]');
        if (twitterImg) twitterImg.setAttribute('content', ogImage);

        // Update Canonical
        const canonicalLink = document.querySelector('link[rel="canonical"]');
        if (canonicalLink && canonical) {
            canonicalLink.setAttribute('href', canonical);
        }
    }, [fullTitle, description, canonical, ogType, ogImage, twitterCard]);

    return null;
};

export default SEO;
