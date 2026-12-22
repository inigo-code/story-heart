// The small words WordNet leaves out (it holds only nouns, verbs, adjectives and adverbs): pronouns, prepositions and
// joining words, and the old forms the classics are full of. Without them "he" was looked up as helium, "as" as arsenic
// and "thou" as a thousand. Written for Story Heart in plain words. A `!` keeps WordNet's own entries out, where all it
// has under the same letters is a symbol or a rarity.

const LIST = `
!i|pronoun|the person speaking or writing
!me|pronoun|the person speaking or writing, when something is done or given to them
my|pronoun|belonging to the person speaking or writing
mine|pronoun|the one or ones that belong to me
myself|pronoun|the person speaking or writing, named again
you|pronoun|the person or people spoken or written to
your|pronoun|belonging to the person or people spoken to
yours|pronoun|the one or ones that belong to you
yourself|pronoun|the person spoken to, named again
!he|pronoun|the man, boy or male animal already spoken of
him|pronoun|that man, boy or male animal, when something is done or given to him
his|pronoun|belonging to him
himself|pronoun|that man or boy, named again
she|pronoun|the woman, girl or female animal already spoken of
her|pronoun|that woman or girl, when something is done or given to her; also, belonging to her
hers|pronoun|the one or ones that belong to her
herself|pronoun|that woman or girl, named again
!it|pronoun|the thing, animal or matter already spoken of
its|pronoun|belonging to it
itself|pronoun|that thing or animal, named again
we|pronoun|the person speaking and one or more others
!us|pronoun|the person speaking and others, when something is done or given to them
our|pronoun|belonging to us
ours|pronoun|the one or ones that belong to us
ourselves|pronoun|the person speaking and others, named again
they|pronoun|the people or things already spoken of; also, one person, when it isn’t said whether a man or a woman
them|pronoun|those people or things, when something is done or given to them
their|pronoun|belonging to them
theirs|pronoun|the one or ones that belong to them
themselves|pronoun|those people or things, named again
this|pronoun|the one here, or the one just spoken of
that|pronoun|the one there, or the one already spoken of; also joins a statement to what comes before it
these|pronoun|the ones here
those|pronoun|the ones there
!who|pronoun|what person or people; also joins what is said of a person to their name
whom|pronoun|what person, when something is done or given to them
whose|pronoun|belonging to what person; also, belonging to the one just named
which|pronoun|what one of several; also joins what is said of a thing to its name
what|pronoun|asks for the name or nature of a thing; also, the thing that
whoever|pronoun|any person at all who
whatever|pronoun|anything at all that; no matter what
everyone|pronoun|every person
anyone|pronoun|any person at all
someone|pronoun|a person not named or not known
something|pronoun|a thing not named or not known
anything|pronoun|any thing at all
nothing|pronoun|not any thing
!a|article|one, or any one, of a kind
!an|article|the form of “a” used before a vowel sound
the|article|points to a particular one, already known or spoken of
and|conjunction|joins words or statements: as well as; then
but|conjunction|joins a statement to one that goes against it: yet; except
!or|conjunction|joins things of which one is chosen, or is true
nor|conjunction|and not, after an earlier “not” or “neither”
so|conjunction|for that reason; in order that
yet|conjunction|but, even so
if|conjunction|on condition that; supposing that; also, whether
because|conjunction|for the reason that
although|conjunction|in spite of the fact that
though|conjunction|in spite of the fact that
unless|conjunction|except if
whether|conjunction|brings in two or more possible cases
while|conjunction|during the time that; also, although
when|conjunction|at what time; at the time that
where|conjunction|in or to what place; in the place that
how|adverb|in what way; to what degree
why|adverb|for what reason
as|conjunction|in the way that; at the same time that; because; also, in the part of
than|conjunction|brings in the second of two things compared
lest|conjunction|for fear that; so as to avoid that
!at|preposition|shows a place, a time or an aim
by|preposition|beside; not later than; through the work or means of
for|preposition|meant to help or be given to; because of; during; also, in old books, because
from|preposition|shows where something starts, or what it comes out of
in|preposition|inside; during; within the time of
into|preposition|to the inside of; to a new state
of|preposition|belonging to; made from; about
off|preposition|away from; down from
on|preposition|touching the top or outside of; about; at the time of
onto|preposition|to a place on top of
to|preposition|towards; as far as; also comes before a verb: “to read”
with|preposition|in the company of; using; having
within|preposition|inside; not beyond
without|preposition|not having; in the absence of; in old books, outside
until|preposition|up to the time of
till|preposition|up to the time of
unto|preposition|to (an old form)
upon|preposition|on
among|preposition|in the middle of; one of
amongst|preposition|in the middle of; one of
between|preposition|in the space or time that separates two things
through|preposition|in at one side and out at the other; by means of
during|preposition|all through, or at some moment in, a length of time
against|preposition|opposed to; touching and pressing on
about|preposition|on the subject of; near to; around
above|preposition|higher than
below|preposition|lower than
under|preposition|beneath; less than
over|preposition|above; across; more than
after|preposition|later than; behind
before|preposition|earlier than; in front of
since|preposition|from a past time until now; also, because
per|preposition|for each
via|preposition|by way of
towards|preposition|in the direction of
toward|preposition|in the direction of
despite|preposition|in spite of
except|preposition|leaving out
!are|verb|the form of “be” used with you, we and they
am|verb|the form of “be” used with I
can|verb|to be able to; to be allowed to
could|verb|the past of “can”; also says that a thing is possible
may|verb|to be allowed to; to be possible; also brings in a wish
might|verb|the past of “may”; also says that a thing is possible
must|verb|to have to; to be certain to
shall|verb|says what is going to happen, or what someone is told or resolved to do
should|verb|ought to; the past of “shall”; also, if it happened that
will|verb|says what is going to happen, or what someone is willing to do
would|verb|the past of “will”; also says what might be so, if something else were
ought|verb|to be bound by duty or good sense to
not|adverb|makes a statement mean its opposite
oh|exclamation|a cry of surprise, pain, joy or longing
ah|exclamation|a cry of surprise, pleasure, pity or understanding
alas|exclamation|a cry of sorrow or regret
!thou|pronoun|you, spoken to one person (an old form)
thee|pronoun|you, when something is done or given to you (an old form)
thy|pronoun|your, spoken to one person (an old form)
thine|pronoun|yours; also “your” before a vowel sound (an old form)
thyself|pronoun|yourself (an old form)
ye|pronoun|you, spoken to more than one (an old form)
hath|verb|has (an old form)
hast|verb|have, used with “thou” (an old form)
doth|verb|does (an old form)
dost|verb|do, used with “thou” (an old form)
art|verb|are, used with “thou” (an old form)
wilt|verb|will, used with “thou” (an old form)
shalt|verb|shall, used with “thou” (an old form)
canst|verb|can, used with “thou” (an old form)
ere|conjunction|before (an old form)
'tis|verb|it is (an old form)
'twas|verb|it was (an old form)
whither|adverb|to what place (an old form)
wherefore|adverb|for what reason; why (an old form)
`;

export type SmallWord = { pos: string; def: string; alone: boolean };

let words: Map<string, SmallWord> | null = null;

/** What a small word means, when it is one. */
export function smallWord(w: string): SmallWord | undefined {
  words ??= new Map(
    LIST.trim()
      .split('\n')
      .map((l) => {
        const [word, pos, def] = l.split('|') as [string, string, string];
        return [word.replace('!', ''), { pos, def, alone: word.startsWith('!') }];
      }),
  );
  return words.get(w.toLowerCase().replace(/[‘’]/g, "'"));
}
