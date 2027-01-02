// Same simulated phone-action catalogue as the original prototype.
// Everything here is fictional/staged content for the performance —
// no real device is ever accessed. "level" gates against the
// participant's chosen control level; "limit" ties an action to a
// hard/soft limit category the participant set during consent.
export const phoneActions = {
  wallpaper: { label: "Change wallpaper", level: 1, title: "Wallpaper changed", detail: "The lock screen has a new background.", area: "Wallpaper" },
  ringtone: { label: "Change ringtone", level: 1, title: "Ringtone changed", detail: "New ringtone · Midnight Signal", area: "Ringtone" },
  food: { label: "Order food", level: 2, title: "Food order", detail: "Simulated order confirmed", items: ["1 × Margherita pizza", "Estimated arrival · 25 minutes"], area: "Food ordering" },
  instagram: { label: "Scroll Instagram", level: 2, title: "Instagram", detail: "Scrolling the sample feed", items: ["@afterhours · City lights", "@weekendwalks · Saturday morning", "@nighttrain · Last stop"], area: "Instagram feed" },
  music: { label: "Play music", level: 2, title: "Music player", detail: "YouTube music", items: [], area: "Music" },
  gallery: { label: "Browse gallery", level: 2, title: "Photo gallery", detail: "Browsing sample photos", items: ["▧ City at dusk", "▧ Weekend walk", "▧ Train window"], limit: "Photos of other people", area: "Photo gallery" },
  messages: { label: "Read messages", level: 2, title: "Messages", detail: "Reading a sample conversation", items: ["Alex · Are we still meeting later?", "Sam · Yes, see you at six."], limit: "Private messages", area: "Messages" },
  search: { label: "Search Google", level: 2, title: "Google search", area: "Web searches" }
};

export const musicSelections = [
  { id: "CFGLoQIhmow", title: "Lofi Girl · Relax / study mix 1" },
  { id: "8b3fqIBrNW0", title: "Lofi Girl · Relax / study mix 2" }
];

export const HARD_LIMIT_OPTIONS = ["Banking apps", "Private messages", "Photos of other people", "Work email", "Location history"];
