import { cv, importedExperience, importedEducation } from '../cv';
import { educationList } from './education';
import { experienceList } from './experience';
import { expertiseList } from './expertise';
import { interests, languages } from './extras';
import { biographyProfile } from './profile';

export const biographyData = {
    profile: cv
        ? { ...biographyProfile, headerRole: cv.headline, pageDescriptionRole: cv.headline }
        : biographyProfile,
    experienceList: importedExperience ?? experienceList,
    educationList: importedEducation ?? educationList,
    expertiseList: cv ? [] : expertiseList,
    extras: {
        languages,
        interests,
    },
};
