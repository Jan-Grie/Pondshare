import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

//Import Namespaces
import enAuth from './resources/en/auth.json';
import enBin from './resources/en/bin.json';
import enCommon from './resources/en/common.json';
import enDashboard from './resources/en/dashboard.json';
import enErrors from './resources/en/errors.json';
import enPonds from './resources/en/ponds.json';
import enPublic from './resources/en/public.json';
import enSettings from './resources/en/settings.json';
import enSidebar from './resources/en/sidebar.json';

//German Imports
import deAuth from './resources/de/auth.json';
import deBin from './resources/de/bin.json';
import deCommon from './resources/de/common.json';
import deDashboard from './resources/de/dashboard.json';
import deErrors from './resources/de/errors.json';
import dePonds from './resources/de/ponds.json';
import dePublic from './resources/de/public.json';
import deSettings from './resources/de/settings.json';
import deSidebar from './resources/de/sidebar.json';

//Dutch Imports
import nlAuth from './resources/nl/auth.json';
import nlBin from './resources/nl/bin.json';
import nlCommon from './resources/nl/common.json';
import nlDashboard from './resources/nl/dashboard.json';
import nlErrors from './resources/nl/errors.json';
import nlPonds from './resources/nl/ponds.json';
import nlPublic from './resources/nl/public.json';
import nlSettings from './resources/nl/settings.json';
import nlSidebar from './resources/nl/sidebar.json';

//French Imports
import frAuth from './resources/fr/auth.json';
import frBin from './resources/fr/bin.json';
import frCommon from './resources/fr/common.json';
import frDashboard from './resources/fr/dashboard.json';
import frErrors from './resources/fr/errors.json';
import frPonds from './resources/fr/ponds.json';
import frPublic from './resources/fr/public.json';
import frSettings from './resources/fr/settings.json';
import frSidebar from './resources/fr/sidebar.json';

const initialLanguage = (window as any).APP_LOCALE || 'en';

i18n.use(initReactI18next).init({
    lng: initialLanguage,
    fallbackLng: 'en',

    interpolation: {
        escapeValue: false,
    },

    resources: {
        en: {
            common: enCommon,
            auth: enAuth,
            bin: enBin,
            ponds: enPonds,
            dashboard: enDashboard,
            sidebar: enSidebar,
            errors: enErrors,
            settings: enSettings,
            public: enPublic,
        },
        de: {
            common: deCommon,
            auth: deAuth,
            bin: deBin,
            ponds: dePonds,
            dashboard: deDashboard,
            sidebar: deSidebar,
            errors: deErrors,
            settings: deSettings,
            public: dePublic,
        },
        nl: {
            common: nlCommon,
            auth: nlAuth,
            bin: nlBin,
            ponds: nlPonds,
            dashboard: nlDashboard,
            sidebar: nlSidebar,
            errors: nlErrors,
            settings: nlSettings,
            public: nlPublic,
        },
        fr: {
            common: frCommon,
            auth: frAuth,
            bin: frBin,
            ponds: frPonds,
            dashboard: frDashboard,
            sidebar: frSidebar,
            errors: frErrors,
            settings: frSettings,
            public: frPublic,
        },
    },
    defaultNS: 'common',
    ns: [
        'common',
        'auth',
        'bin',
        'ponds',
        'dashboard',
        'sidebar',
        'errors',
        'settings',
        'public',
    ],
});

export default i18n;
