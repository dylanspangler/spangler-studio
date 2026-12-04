export const studio = {
  weddingName: "DS Wedding Films",
  mediaName: "Spangler Media",
  legalName: "Spangler Media LLC",
  owner: "Dylan Spangler",
  phone: "(908) 335-5900",
  email: "dylan@spanglermediaco.com",
  hours: "Mon – Sun 9:00 am – 5:00 pm",
  location: "Clinton, NJ",
  instagram: "https://www.instagram.com/dsweddingfilms/",
  facebook: "https://www.facebook.com/profile.php?id=100087739943956",
};

export const weddingNav = [
  { href: "/", label: "Home" },
  { href: "/films", label: "Films" },
  { href: "/packages", label: "Packages" },
  { href: "/faq", label: "FAQ" },
  { href: "/inquire", label: "Contact" },
];

export const hero = {
  title: "Capturing your love through artful & timeless film.",
  body: "I'm a wedding filmmaker based out of Clinton, NJ. I believe every love story deserves to be told in its own unique way. My goal is simple: when you watch your wedding film, I want you to feel every emotion you experienced on that special day all over again. This work is deeply meaningful to me because I get to create something timeless, something that will carry the joy, love, and memories of your wedding for a lifetime. It's not just about filming moments; it's about crafting a keepsake that becomes a cherished part of your story forever.",
};

export const testimonials = [
  {
    name: "Taylor H",
    quote:
      "My husband and I love our wedding video so much and have already watched the video countless times. We can’t thank Dylan enough for capturing the day so well. His work is incredible",
  },
  {
    name: "Mary B",
    quote:
      "I reached out to Dylan very last minute to record my daughters wedding. Thank goodness it was on a Thursday. Dylan came through for us and did a fantastic job. We couldn't be happier👏👏👏👏👏 He was so easy to work with, Great at communicating, professional, and does beautiful work!",
  },
  {
    name: "Kiley M",
    quote:
      "Dylan was an exceptional addition to our wedding! His easy going personality and professionalism was so wonderful to work with and he crafted such an amazing video for us to cherish forever. Thank you so much for contributing to our special day!",
  },
];

export type Film = { id: string; title: string; couple: string };

export const films: Film[] = [
  { id: "U4odklKCVZM", title: "Kristin + Robert Wedding Film", couple: "Kristin + Robert" },
  { id: "OlNvFWHJJj0", title: "Michelle + Philip | Sneak Peak Wedding Film", couple: "Michelle + Philip" },
  { id: "UzfUs9G4Uuw", title: "Julianne + Zack", couple: "Julianne + Zack" },
  { id: "-fzkX4DDZ1E", title: "Christian + Brandon Social Media", couple: "Christian + Brandon" },
  { id: "ItyJbFU1KYM", title: "Nicole + Darian Wedding Film", couple: "Nicole + Darian" },
  { id: "O_KoyH-8wes", title: "Emily + Micheal Official Highlight", couple: "Emily + Micheal" },
  { id: "LQykfiuG_FA", title: "Jennifer + Stephanie Wedding Highlight", couple: "Jennifer + Stephanie" },
  { id: "yaog0i6M70M", title: "Briana + Steven", couple: "Briana + Steven" },
  { id: "1HBsqCttEeY", title: "Sarah + Ricky Feature Film 4K", couple: "Sarah + Ricky" },
  { id: "usCw1ZTjWRg", title: "Michelle + Philip Full Film", couple: "Michelle + Philip" },
];

export const packages = [
  {
    name: "Basic",
    numeral: "I",
    price: "$2,650",
    cents: 265_000,
    items: [
      "One videographer",
      "8 hours of coverage",
      "2–3 minute highlight film",
      "Ceremony film",
      "Aerial drone footage*",
    ],
  },
  {
    name: "Classic",
    numeral: "II",
    price: "$3,600",
    cents: 360_000,
    items: [
      "Two videographers",
      "8 hours of coverage",
      "7–9 minute highlight film",
      "Ceremony film",
      "Aerial drone footage*",
    ],
  },
  {
    name: "Signature",
    numeral: "III",
    price: "$4,350",
    cents: 435_000,
    items: [
      "Two videographers",
      "10 hours of coverage",
      "7–9 minute highlight film",
      "Ceremony film",
      "Speeches film",
      "Aerial drone footage*",
    ],
  },
  {
    name: "Legacy",
    numeral: "IV",
    price: "$5,150",
    cents: 515_000,
    items: [
      "Two videographers",
      "10 hours of coverage",
      "Documentary film",
      "7–9 minute highlight film",
      "Social media teaser",
      "Aerial drone footage*",
    ],
  },
];

export const filmLengths = [
  { name: "Social media teaser", length: "60 seconds" },
  { name: "Highlight film", length: "2–3 or 7–9 minutes" },
  { name: "Ceremony film", length: "30–60 minutes" },
  { name: "Speeches film", length: "15–30 minutes" },
  { name: "Documentary film", length: "60–90 minutes" },
];

export const documentaryIncludes = [
  "Getting ready",
  "First look",
  "Ceremony",
  "Reception",
  "Speeches",
];

export const addOns = [
  "Extra hour of coverage — $275 with two videographers, $175 with one",
  "Social media teaser — $275",
  "Speeches film — $250",
];

export const packageNote =
  "Aerial drone footage is included in every package where the venue and airspace allow. Travel within 50 miles of Clinton, NJ is included. Beyond that, a per-mile fee applies and is quoted in your proposal. A 50% deposit holds your date.";

export const faqs = [
  {
    q: "What is the ceremony and reception edit?",
    a: "The ceremony film lets you watch the whole ceremony in full from start to finish. It normally runs 30-60 minutes, with 2-4 cameras set up so we can cut between different angles. It starts with everyone walking down the aisle and ends with everyone walking back. The speeches film covers every toast and speech with clean audio. The documentary film covers your whole day from getting ready through the reception, including the ceremony and speeches. These films are mainly for rewatching the whole event, home-video style. Even if you don't choose them, every event will still be featured in your highlight film.",
  },
  {
    q: "What's the difference between the Social Media Teaser and the Highlight film?",
    a: "The Social Media Teaser is a fast-paced 60-second recap of the whole day, made for sharing on social media. It gives everyone a glimpse of all the most exciting parts of the day, like watching a movie trailer of your wedding. The Highlight film is longer and tells more of the story of your whole day. It comes as a 2-3 minute film in the Basic package, or a 7-9 minute film in the Classic, Signature and Legacy packages.",
  },
  {
    q: "How long until I get my video?",
    a: "Your video will typically be delivered within 8 weeks of your wedding day. The contract allows up to 6 months, depending on the package and our backlog of other wedding videos.",
  },
  {
    q: "What’s the deposit, and how can I pay?",
    a: "A 50% deposit is due the day the contract is signed to reserve your date. I accept credit card, Venmo, Apple Pay, cash, or paper check.",
  },
  {
    q: "Why is a second shooter so important?",
    a: "Having a second shooter on board makes the whole day run much more smoothly and lets us film 2 places at once (like the bride and groom getting ready at separate locations). It also gives you 2 separate angles, wide and tight, on every event. Just as important, it keeps us on schedule: we can set up efficiently without rushing or cutting corners to keep pace throughout the day.",
  },
  {
    q: "Are your packages customizable?",
    a: "Yes! You can remove, swap, or add services to any package to fit the needs of your wedding day.",
  },
  {
    q: "What do you mean by high-quality audio?",
    a: "Great visuals are only half of it: audio is 50% of the film. That’s why we put a lavalier mic on the groom during the first look and ceremony to capture anything special being said, along with the officiant (during the ceremony) and the bride’s dad if he’s also doing a first look. Depending on what the DJ allows, we also record everything said through the microphone during the ceremony and speeches.",
  },
  {
    q: "Are there any travel fees?",
    a: "Any venue within 50 miles (one way) is free of charge. Beyond that, travel is $0.70 per mile (one way). Example: a venue 78 miles away adds about a $20 travel fee (28 extra miles × $0.70).",
  },
  {
    q: "Can we get raw footage?",
    a: "To protect my business and its reputation, I no longer offer raw footage as an add-on.",
  },
  {
    q: "Do we get to pick the music for the video?",
    a: "We ask that our clients trust us with all creative aspects involved in our work, and we will select the music for the film. This allows us creative freedom to deliver our style of wedding cinema, and also to comply with all music copyright laws and support other creative artists. We will secure usage rights and cover all music rights fees for any songs used in your soundtrack.",
  },
  {
    q: "Are you insured?",
    a: "Yes, we carry a full liability insurance policy, and we are a registered business.",
  },
];

export const howFoundOptions = [
  "Instagram",
  "Google",
  "The Knot or WeddingWire",
  "Friend or family",
  "Vendor referral",
  "Other",
];

export const mediaNav = [
  { href: "/media", label: "Home" },
  { href: "/media/about", label: "About" },
  { href: "/media/digital", label: "Digital marketing" },
  { href: "/media/fpv", label: "FPV & drone" },
  { href: "/media/real-estate", label: "Real estate" },
  { href: "/media/contact", label: "Contact" },
];

export const mediaHero = {
  region: "NY | NJ | PA",
  title: "Aerial & Ground Videography Services",
  body: "Creating High-Quality, Engaging Video Content for Businesses and Events",
};

export const mediaServices = [
  {
    href: "/media/digital",
    title: "Digital Marketing",
    body: "Create an advertisement to engage with potential clients",
    uses: ["Paid advertising", "Websites", "Social media"],
  },
  {
    href: "/media/fpv",
    title: "FPV & Drone Videography",
    body: "Elevate your visuals with dynamic angles from the air and inside the space",
    uses: ["Interior home tours", "Car rollers", "Action sports", "Small films"],
  },
  {
    href: "/media/real-estate",
    title: "Real Estate",
    body: "Market your listings with eye-catching photo, video, drone, and 3D services",
    uses: [
      "Interior / exterior / aerial photos",
      "Video walkthrough",
      "Drone tour",
      "3D tour",
      "Floor plans",
    ],
  },
];

export const directorBio = [
  "Spangler Media is a local visual media company founded and directed by Dylan Spangler. Specializing in crafting engaging, high-end digital experiences across multiple platforms, we are dedicated to supporting the growth and visibility of brands, agencies, and artists striving to make an impact.",
  "At Spangler Media, we emphasize creativity, authenticity, and storytelling excellence. By collaborating closely with your marketing team, we aim to uncover your unique narrative and transform it into visually captivating content that resonates deeply with your audience.",
  "Our passion lies in bringing ambitious visions to life. We have successfully produced corporate films, promotional content, and dynamic video projects tailored to each client's needs. Additionally, our expertise extends to drone videography, including the innovative use of FPV (First-Person View) drones. FPV drones have revolutionized the media landscape, providing groundbreaking perspectives and immersive experiences previously impossible to achieve, adding excitement and a distinctive edge to every project.",
  "Spangler Media began as a dream and evolved into reality through commitment, creativity, and relentless innovation. Share your dream with us, and together, we'll craft an awe-inspiring video that could truly make a difference.",
];

export const directorPersonal = [
  "My name is Dylan Spangler. I am a professional videographer and drone pilot. Over the last 5+ years, I have successfully built my own media company, collaborating with a diverse range of businesses across the tri-state area to create compelling visual narratives.",
  "My journey began by filming weddings and producing corporate films, showcasing businesses through engaging storytelling. I have worked extensively business-to-business, helping companies effectively communicate their brand message through high-quality video content.",
  "Recognizing the exciting possibilities in aerial imagery, I expanded into drone videography. This includes leveraging the cutting-edge technology of FPV (First-Person View) drones, which have significantly transformed the industry by providing dynamic, immersive perspectives previously unattainable. FPV drones offer thrilling and innovative ways to capture scenes, bringing an unprecedented sense of excitement and depth to visual storytelling, marketing campaigns, and inspections for construction sites and infrastructure projects.",
  "I believe every film, when crafted with creativity and attention to detail, becomes a meaningful work of art. Each project offers me a unique chance to create something impactful and memorable, tailored specifically to my clients’ visions and goals.",
  "Outside of filming, I enjoy continuously exploring new technologies, refining my creative skills, and staying up-to-date with industry trends to offer my clients innovative solutions. I'm always eager to learn, collaborate, and share ideas.",
  "If you'd like to collaborate, please reach out—let's discuss how I can help bring your ideas to life. I'm also open to various partnerships and believe every collaboration is a chance to learn and grow together.",
];

export const meetDylan =
  "Dylan is a filmmaker whose passion for storytelling spans from the ground to the skies. With 5+ years of experience in crafting cinematic narratives, he uses drone technology to capture stunning aerial perspectives that enhance each project's visual impact. From corporate media to personal storytelling, Dylan brings a skilled and professional approach to each project, combining technical expertise with a creative touch. His goal is to deliver captivating, high-quality visuals that leave a lasting impression.";

export const reIntro = [
  "We offer a comprehensive range of real estate photography services designed to meet the unique needs of property professionals. Our commitment is to provide you with captivating visual assets that make your listings shine.",
  "Our photography service focuses on bringing the heart and soul of properties to life. We understand that photos are paramount in the marketing of properties, as they serve as the first impression for potential buyers. Our expert photographers use advanced techniques and lighting to capture the warmth, character, and unique features of each room.",
  "Fly-throughs play a crucial role in modern real estate marketing by offering potential buyers a dynamic and immersive viewing experience, letting them see the exterior and interior in one video.",
  "We provide a fresh, captivating perspective using cutting-edge drone technology, offering a unique vantage point that traditional photography simply can't match. Drone services are included in our photo and video packages.",
  "In the digital age, buyers crave immersive experiences, and our virtual tours service delivers just that. We create interactive experiences that allow potential buyers to explore every nook and cranny of a property from the comfort of their computer or mobile device.",
  "Serving as a visual representation of the property's interior, a floor plan offers potential buyers a clear understanding of the flow and functionality of the space.",
  "At Spangler Media, we are more than just photographers – we are your dedicated partners in the world of real estate. With a passion for both photography and the property market, our team combines creativity, technical expertise, and a deep understanding of real estate trends to provide you with exceptional visual solutions.",
  "Hi, I'm the owner of Spangler Media and have been shooting real estate for 5+ years. I'm based in Clinton, NJ, and shoot throughout New Jersey, New York, and Pennsylvania. I take a lot of pride in my work and strive to stand out from other marketing providers.",
];

export const reFaqs = [
  {
    q: "How long does it typically take to receive the edited photos after a photo shoot?",
    a: "We understand the importance of quick turnaround times in the real estate industry. Typically, you can expect to receive your edited photos within 24 to 48 hours after the photo shoot. However, this may vary slightly depending on the complexity of the project and the volume of images. Rest assured, we prioritize efficiency without compromising on quality.",
  },
  {
    q: "Can I request specific shots or angles for the photography session?",
    a: "Absolutely! We encourage our clients to share their vision and specific shot requests with us. Before the photo shoot, our team will consult with you to understand your preferences and priorities. We are committed to tailoring our photography services to meet your unique needs, ensuring that we capture the shots that matter most to you.",
  },
  {
    q: "What equipment and technology do you use for aerial and drone photography?",
    a: "For our aerial and drone photography services, we utilize state-of-the-art drone equipment equipped with high-resolution cameras. These drones are operated by experienced and licensed drone pilots who adhere to all safety regulations. Our technology allows us to capture stunning aerial images and videos, showcasing your property from breathtaking angles. We are committed to delivering the highest quality aerial photography to make your listings stand out.",
  },
];

export const reTiers = [
  {
    size: "Under 2000 sqft",
    rows: [
      ["Photography", "$250"],
      ["Videography", "Contact for quote"],
      ["Drone tour", "$400"],
      ["3D tour", "$250"],
      ["Floor plans", "$75"],
    ],
  },
  {
    size: "2000 – 3500 sqft",
    rows: [
      ["Photography", "$300"],
      ["Videography", "Contact for quote"],
      ["Drone tour", "$500"],
      ["3D tour", "$300"],
      ["Floor plans", "$100"],
    ],
  },
  {
    size: "Over 3500 sqft",
    rows: [
      ["Photography", "$350"],
      ["Videography", "Contact for quote"],
      ["Drone tour", "$600"],
      ["3D tour", "$350"],
      ["Floor plans", "$125"],
    ],
  },
];

export const reAddOns = [
  "Dusk photos (up to 10) — $100",
  "Motion graphics and title animations — $75",
  "Drone coverage — $75",
  "Drone property outline (up to 3) — $50",
];

export const fpvCopy = [
  "Unlike traditional still images or even standard video tours, FPV drone tours give viewers a first-person, floating point of view, letting them virtually glide through rooms and over furniture. It's a perspective they couldn't experience even in person.",
  "This immersive approach helps potential buyers understand the property's layout, which can be hard to grasp through photos or standard videos alone.",
  "A well-executed fly-through also saves you time with cold leads. Instead of touring buyers who aren't really interested, the drone tour filters out low-intent viewers so the people who contact you are more serious.",
  "FPV drone tours provide a more complete and realistic representation of the home, boosting buyer engagement and helping buyers picture themselves living in the space.",
  "For realtors, adding FPV drone tours to your marketing shows innovation and a commitment to an exceptional viewing experience, increasing your chances of attracting qualified buyers and closing deals.",
];

export const fpvIncludes = [
  "Exterior and interior drone tour",
  "24-hour turnaround",
  "Fully edited and color graded",
  "Logo and text included",
];

export const fpvPrices = [
  ["Under 2000 sqft", "$400"],
  ["2000 – 4000 sqft", "$500"],
  ["4000+ sqft", "$600"],
  ["Commercial / industrial", "$750"],
];

export const reServicesNeeded = [
  "Photography",
  "Video walkthrough",
  "Aerial photo or video",
  "FPV fly-through",
  "3D tour",
  "Floor plans",
  "Digital marketing",
];

export const questionnaireFields: { key: string; label: string; type: "text" | "textarea"; hint?: string }[] = [
  { key: "partner_1", label: "Partner 1 full name", type: "text" },
  { key: "partner_2", label: "Partner 2 full name", type: "text" },
  { key: "ceremony_venue", label: "Ceremony venue and address", type: "text" },
  { key: "ceremony_time", label: "Ceremony start time", type: "text" },
  { key: "reception_venue", label: "Reception venue and address", type: "text" },
  { key: "reception_time", label: "Reception start time", type: "text" },
  { key: "getting_ready_a", label: "Getting-ready location, partner 1", type: "text" },
  { key: "getting_ready_b", label: "Getting-ready location, partner 2", type: "text" },
  { key: "first_look", label: "First look", type: "textarea", hint: "Yes or no, and where and when if yes." },
  { key: "timeline", label: "Day-of timeline", type: "textarea" },
  { key: "party", label: "Wedding party names", type: "textarea" },
  { key: "formals", label: "Family formals you want", type: "textarea" },
  { key: "officiant", label: "Officiant", type: "text" },
  { key: "planner", label: "Planner or day-of coordinator", type: "text" },
  { key: "dj", label: "DJ or band, and whether a board feed is allowed", type: "textarea" },
  { key: "must_capture", label: "Moments we cannot miss", type: "textarea" },
  { key: "avoid", label: "People or moments to handle gently", type: "textarea" },
  { key: "restrictions", label: "Ceremony restrictions", type: "textarea", hint: "Unplugged ceremony, aisle rules, venue limits." },
  { key: "reception_events", label: "Reception events", type: "textarea", hint: "Entrance, dances, toasts, cake, exit." },
  { key: "day_of_phone", label: "Day-of phone", type: "text" },
  { key: "notes", label: "Anything else", type: "textarea" },
];

export const defaultAgreement = `WEDDING CLIENT AGREEMENT
{{legal_name}}, doing business as DS Wedding Films ("Filmmaker")
and {{couple_names}} ("Client")

Wedding date: {{wedding_date}}
Venue: {{venue}}
Package: {{package_name}}

This starter agreement is built from the terms published on dsweddingfilm.com. Replace this text in Admin → Contracts with the full VidLead agreement before you send it to a real couple.

1. Services
The Filmmaker will provide the {{package_name}} coverage described in the proposal ({{package_details}}). Aerial drone footage is included where the venue and airspace allow. Travel within 50 miles of Clinton, NJ is included. Beyond that, travel is $0.70 per mile, one way, and is quoted before the wedding.

2. Investment
Total investment: {{total}}.
A 50% deposit of {{deposit}} is due the day this agreement is signed to reserve the date. The Filmmaker accepts credit card, Venmo, Apple Pay, cash, or paper check. The remaining balance is invoiced separately and is due before the wedding day.

3. Delivery
The film is typically delivered within 8 weeks of the wedding day. The Filmmaker may take up to 6 months, depending on the package and the backlog of other wedding films.

4. Creative control and music
The Client trusts the Filmmaker with the creative edit, including music selection. The Filmmaker secures usage rights and covers music rights fees for songs used in the soundtrack.

5. Raw footage
Raw footage is not offered.

6. Audio
The Filmmaker records ceremony and speech audio, including a lavalier when the day allows and a feed from the house microphone when the DJ or venue permits it.

7. Signature
Typing a name below is the Client's signature. The name, the time, and the IP address are stored with this agreement.
`;

export const WEDDING_STAGES = [
  "New Inquiry",
  "Nurturing",
  "Appointment Booked",
  "Consultation Complete",
  "Contract Sent",
  "Contract Signed",
  "Delivered",
  "Cold / Lost",
] as const;

export const BUSINESS_STAGES = [
  "New Inquiry",
  "Qualified",
  "Proposal Sent",
  "Contract Sent",
  "Booked",
  "In Production",
  "Delivered",
  "Lost",
] as const;

export const REAL_ESTATE_STAGES = [
  "New Inquiry",
  "Quote Sent",
  "Booked",
  "Shot",
  "Editing",
  "Delivered",
  "Paid",
  "Lost",
] as const;

export function stageKind(name: string): "open" | "won" | "lost" {
  if (name === "Cold / Lost" || name === "Lost") return "lost";
  if (name === "Delivered" || name === "Paid") return "won";
  return "open";
}
