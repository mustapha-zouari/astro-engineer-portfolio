import { cv } from './cv';
const firstName = cv?.name.split(' ')[0] ?? 'FirstName';
const lastName = cv?.name.split(' ').slice(1).join(' ') ?? 'LastName';
const fullName = cv?.name ?? `${firstName} ${lastName}`;
const resumeDownloadName = `${firstName.toLowerCase()}-${lastName.toLowerCase()}-resume.pdf`;

export const siteConfig = {
    firstName,
    lastName,
    fullName,
    role: cv?.headline ?? 'Software Engineer',
    title: cv ? fullName + ' | ' + cv.headline : 'Software Engineer Portfolio',
    description:
        cv?.summary ??
        'A personal portfolio and engineering blog for a software engineer, built with Astro.',
    author: fullName,
    keywords:
        cv?.skills.join(', ') ??
        'software engineer, portfolio, blog, web development, architecture',
    siteUrl: 'https://example.com',
    profileImage: '/profile.svg',
    profileImageAlt: `${fullName} profile illustration`,
    resumePath: '/resume.pdf',
    resumeDownloadName,
    openToWork: false,
    openToWorkLabel: 'Open to Work',
    navigation: [
        { label: 'Home', href: '/' },
        { label: 'Biography', href: '/biography' },
        { label: 'Blog', href: '/blog' },
        ...(!cv || cv.showExistingContacts ? [{ label: 'Contact', href: '#contact' }] : []),
    ],
    accessibility: {
        menuToggleLabel: 'Toggle menu',
        backToTopLabel: 'Back to top',
        themeToggleLabel: 'Theme toggler',
    },
};
