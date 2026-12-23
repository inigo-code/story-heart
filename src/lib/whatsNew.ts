// "What's new" after every update (Heart Apps rule): bump `id` and write its lines with each release or eas update.

import { hasWidget } from '@/widget/widgets';

import { canPush } from './push';

export const WHATS_NEW = {
  id: 35,
  lines: [
    // The same for news at once, which came with the build after it (push.ts).
    ...(canPush() ? ['News from friends the moment it happens: a comment, a reply, a cheer or a book they send you. Turn on Notes from friends, at the foot of Friends.'] : []),
    // An app from before the widget gets the rest over the air, and hears of it with its next version.
    ...(hasWidget() ? ['A widget for your home screen: the book you’re reading, how far you are, and Sudar keeping your streak warm. Tap it to read on. Add it from Settings.'] : []),
    'A new You page: a card in the colours of the book you’re reading, with your year’s goal on it, and your statistics, Recap, lists and friends a tap away.',
    'A heart on every book’s page: tap it to like the book, as many as you please. They wait for you in Liked books, on You.',
    'Lists: gather books under a name of your own, such as Rainy evenings or For Amma. They’re on You, and a book joins one from its own page.',
    'Writers have their faces: choosing a favourite author shows their photo almost at once, and book covers in search come faster.',
    'Clear, a typeface made to be easy to read by the Braille Institute, for tired eyes. It’s in the reader, under Type and page.',
    'Little Nemo in Slumberland: 60 Sunday pages from 1906 and 1907, a boy’s dreams painted as big as a newspaper. Go panel by panel to read the words.',
    'Mimi & Eunice: 156 short strips by Nina Paley about love, art, money and arguing, laid out for a phone.',
    '74 more picture books, each in English and Tamil: Miss Laya’s hungry motorbike, a crab’s first day at the beach, a year of seasons with Meenu. Twelve Little libraries help you find them.',
    'The First Funnies: Krazy Kat, Buster Brown, Bringing Up Father and the Rarebit Fiend, 150 pages from the first years of newspaper comics.',
    'First Woman: two graphic novels from NASA, about an astronaut called Callie, her robot and their work on the Moon.',
    '19 issues of Feature Comics, with Doll Man, who can shrink to the size of a doll and still win.',
    'Key ideas of 13 classics you can go on to read here in full, free, from the Tao Te Ching and the Bhagavad Gita to Self-Help and Up from Slavery.',
    'Articles opens on your feeds, with Read later beside them.',
    'Fixed: opening a book whose page was already open underneath could leave the app blank, the Recap of a quiet month couldn’t be read in the dark look, and some books’ picture captions ran off the page.',
    'Superheroes are here: 55 American comic books from 1939 to 1950, free to read. A robot called Bozo, Captain Triumph, who is two brothers in one, and Kid Eternity, who can call up anybody from history. They’re in Library, under Comics.',
    'Comics have a reader of their own: pinch to zoom in, tap twice for a closer look, and pages that follow your finger.',
    'Panel by panel: each picture of a comic fills the screen in turn. It’s in the controls at the foot of the page.',
    'See every page of a comic at once and go to it by eye, and watch the pages go by as you drag the place bar.',
    'Hold a comic’s page to share it or mark it. At the end of an issue, the next one is a tap away.',
    'Old comics can be shown cleaner, softer for the evening, or in grey, with the blank margins trimmed.',
    'The free library is three times the size: 15,000 English books, with more in every kind, from mystery and science fiction to health and business. The Art of War, Tao Te Ching, the Bhagavad Gita and the Dhammapada are in.',
    '5,700 audiobooks to listen to, where there were 1,800.',
    'A new kind, Young adult: whole novels written for young readers.',
    'MiniFantasyTheater, eight books of short, painted comics with dragons, witches and a parrot who is always sure. Comics stand by series now, so the next one is a tap away.',
    'Search puts the closest book first: a title, then its author’s own books. It no longer minds accents, so bronte finds Brontë.',
    'Ancient wisdom, a new Little library: India, China and Greece, two thousand years on.',
    'Library is shorter: the six featured books that never changed are gone from the middle of it. You can still find and read them all.',
    'Unglue.it’s free ebooks are in your Net Library now, with a search box: novels, history, science and more. Don’t want it? Hold its card in Library to take it off.',
    'Friends can say more: comment on a book on a friend’s shelves, for all of their friends to read, or write to them alone. Yours to delete at any time.',
    'Cheer a friend’s new badge, or just say hello, from their page or from Friends.',
    'A friend’s page shows their favourites, their badges and the books you’ve both read, with both your stars. You choose what yours shows, in Your profile.',
    'People you may know: let friends of your friends find you, if you like. It’s off until you turn it on.',
    'Your badges stand in a lit case on You, with the next one to win beneath them.',
    'Settings have a page of their own, behind the gear at the top of You.',
    'Report a comment, a review or a person, and block anyone you’d rather not meet. They aren’t told.',
    'New badges: 40 little objects, from a matchlight to a crown of flame, on shelves of their own. See which is closest, earn eight surprises, win titles as you go, and wear up to three on your profile.',
    'Favourites: choose your favourite books, authors, podcasts and a line you love. They’re on You, and a book can join them from its own page.',
    'Bring your books from Goodreads or StoryGraph: your shelves come with their dates, stars and reviews, and the books that are free here open and read. It’s in You, under Library.',
    'Your shelves can be sorted by title, author or stars, and a long shelf has a box to find a book in.',
    'Moved a book to the wrong shelf? Tap Undo, and it goes back with its place, dates and stars.',
    'Sudar asks after the book you’re reading, is proud the day you finish one, and leaves its own notes among your reading reminders.',
    'Net Library is safer: your name and password go only to your own library, never to a site it links to, and adding a library again while it’s down no longer loses it.',
    'Fixed: long Tamil novels such as Ponniyin Selvan stopped before they were all here. They now download to the end, and if the connection drops, Try again goes on from where it stopped.',
    'Reading aloud no longer stops at “Mrs.” or at an initial, and looking up a small word such as “he” or “thou” says what it means.',
  ],
};
