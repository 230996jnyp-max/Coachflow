import { LEGAL_CONTACT } from "@/lib/legal";

/** A paragraph (string) or a bullet list (string[]). */
export type Block = string | string[];
export interface Sec {
  id: string;
  title: string;
  body: Block[];
}

const C = LEGAL_CONTACT;

/*
 * The Terms of Use. Plain language, numbered so any clause can be pointed to ("clause 11.8"). Keep the numbers in step with the
 * cross-references inside the text (sections 6, 8, 11, 12, 13, 22 and 24 refer to each other).
 */
export const SECTIONS: Sec[] = [
  {
    id: "who",
    title: "1. Who we are and what CoachFlow is",
    body: [
      "1.1 CoachFlow is software. It helps personal trainers and coaches manage their clients, bookings, workouts and payments, it lets gyms run their coaches and classes, and it lets people log and plan their own training. It includes the website at coachflow.pro, the web app, any mobile apps, and the related features and support we provide (together, the “Service”).",
      "1.2 CoachFlow is not a gym, a personal trainer, a medical or healthcare provider, a dietitian, a bank or an employer of any coach. Coaches and trainers who use the Service are independent people or businesses. We provide the tools; they provide the coaching.",
      `1.3 In these Terms, “we”, “us” and “our” mean CoachFlow, the operator of the Service. When our company registration is complete we will add our registered name, number and address to this page. Until then you can always reach us at ${C}.`,
    ],
  },
  {
    id: "definitions",
    title: "2. Words we use",
    body: [
      "In these Terms:",
      [
        "“Coach” means a person who uses the Service to coach others. “Trainer” means a Coach who takes video consults (clause 13).",
        "“Client” means a person who uses the Service because a Coach has accepted them, or added them, as their client.",
        "“Solo User” means a person who uses the Service to train on their own, without a Coach.",
        "“Gym” means a gym, studio or other business account on the Service. “Gym Owner” means the person who owns that account, and “Gym Staff” means coaches, admins and others the Gym Owner gives a role in it.",
        "“Content” means anything you put into the Service: workouts, notes, measurements, food entries, photos, videos, messages, forms, profile details, reviews and so on.",
        "“Plan” means a paid subscription to the Service. “Add-on” means an optional extra you pay for, such as an AI assistant.",
        "“AI Features” means features that use artificial intelligence, such as reading workout notes, estimating food, building training plans, the voice assistant, the monthly AI review and the help chat.",
        "“Third-Party Services” means services run by others that the Service uses or links to, such as Stripe, Daily, Google Maps, Google and Facebook sign-in, email providers, hosting providers and AI providers.",
        "“You” means the person using the Service. If you use it for a business (for example a Gym), “you” also means that business.",
      ],
    ],
  },
  {
    id: "accepting",
    title: "3. Accepting these Terms, and changes to them",
    body: [
      "3.1 By creating an account, ticking the box that says you agree, or using the Service, you agree to these Terms. You also agree to our Privacy Policy, which explains how we handle personal information and forms part of this agreement. If you do not agree, please do not use the Service.",
      "3.2 If you accept these Terms for a business, you confirm that you have the authority to bind it.",
      "3.3 We may change these Terms, for example when we add features or when the law changes. We will tell you in the app or by email. Where a change is material and not required by law or for security, we will give you at least 30 days’ notice. If you keep using the Service after a change takes effect, you accept the new Terms. If you do not accept them, stop using the Service and cancel any Plan before the change takes effect.",
      "3.4 Some features have extra terms or are subject to Third-Party Services’ terms (for example Stripe’s terms for payments, and the terms of the Apple App Store and Google Play for mobile apps). Where extra terms apply we will point you to them, and if they conflict with these Terms, the extra terms win for that feature.",
    ],
  },
  {
    id: "accounts",
    title: "4. Who can use CoachFlow, and your account",
    body: [
      "4.1 You must be at least 13 years old. If you are under 18, a parent or guardian must agree to you using CoachFlow and to these Terms. You must also be able to enter into a binding agreement under the law that applies to you.",
      "4.2 Some features are not available to anyone under 18: the AI Features, calorie and food tracking, and video consults. A Coach or Gym with clients under 18 must get the agreement of each client’s parent or guardian, must follow the law about working with young people, and is responsible for safeguarding them.",
      "4.3 Give true and complete details when you sign up and keep them up to date. One account belongs to one person. Do not share your account or use someone else’s.",
      "4.4 Keep your password private and use a strong one. You are responsible for everything done under your account. Tell us at once if you think someone else has used it.",
      "4.5 If a Coach or Gym Owner creates an account for you, you will get a temporary password that you must change when you first sign in.",
      "4.6 If you sign in with Google or Facebook, you must follow that provider’s terms too. We receive only the details described in our Privacy Policy.",
      "4.7 We may refuse to create an account, or ask you to confirm who you are, if we have a good reason, for example to prevent fraud or abuse. We may remove accounts that were never confirmed.",
    ],
  },
  {
    id: "roles",
    title: "5. Account types and how they connect",
    body: [
      "5.1 Coaches. A Coach can add clients, book sessions, set workouts and programs, take payments from clients (clause 12), and use the other tools in the Service.",
      "5.2 Clients. A Client is linked to a Coach once the Coach accepts them (for example when the Client enters the Coach’s 6-digit coach code) or adds them. Once linked, the Coach can see the information in the Service that the Coach needs to coach the Client, as described in the Privacy Policy. A Client can ask their Coach or us to end the link, and a Coach can remove a Client. If a Coach deletes a Client, the training and food information the Coach kept about that Client is deleted too (see the Privacy Policy).",
      "5.3 Solo Users. A Solo User trains on their own. They may later link to a Coach, or buy video consults and AI Plans.",
      "5.4 Gyms. A Gym Owner is responsible for the Gym’s account, for the Gym Staff they invite, for the roles and permissions they give them, and for making sure Gym Staff follow these Terms. What Gym Staff can see and do depends on the role the Gym Owner gives them. A Client can be moved between Coaches inside a Gym only with the Client’s consent.",
      "5.5 If a Coach’s account ends, their clients’ accounts stay open but are no longer linked to that Coach. If a Gym’s account ends, its Coaches’ accounts stay open on their own.",
      "5.6 CoachFlow administrators can access account information when needed to run the Service, give support, keep it secure, investigate a report, or comply with the law. We do not do this for any other reason.",
    ],
  },
  {
    id: "coaches",
    title: "6. If you are a Coach, Trainer or Gym",
    body: [
      "6.1 You are independent. You are not our employee, agent, partner or representative, and nothing in these Terms creates an employment, agency, partnership or joint-venture relationship between you and us. We do not control how you coach.",
      "6.2 You are responsible for your qualifications, insurance, licences and registrations, and for following every law that applies to your business and to the advice and sessions you give, including health and safety, consumer protection, tax and employment law.",
      "6.3 You are responsible for the advice, plans, programs, sessions and communications you give your clients, including any plan or suggestion made by an AI Feature that you accept, approve, assign or pass on. Check it first. You must not coach, diagnose or treat anything you are not qualified for, and you must refer clients to a medical professional when that is the right thing to do.",
      "6.4 You are responsible for getting your clients’ informed consent (including for photos, measurements, health information and videos), for collecting and handling their personal information lawfully (including under Singapore’s Personal Data Protection Act), and for keeping it safe. You must tell your clients how you use the information about them that you keep in CoachFlow.",
      "6.5 What you show about yourself, such as your qualifications, experience, gym, photo and reviews, is provided by you. We do not check it unless we expressly say so, and we do not promise that any Coach or Trainer is qualified, suitable or available.",
      "6.6 Your arrangements with your clients are between you and them: prices, packages, credits, cancellation rules, late and no-show rules, refunds and the quality of your sessions. CoachFlow records what you set up but is not a party to those arrangements (clause 12).",
      "6.7 If a client reports pain or a problem, the Service may notify you. That alert is a convenience, not a monitoring, emergency or medical service. You remain responsible for responding appropriately.",
      "6.8 Add only exercise videos and other media that you filmed or have the right to use, and make sure anyone who appears in them has agreed to be shown to your clients.",
    ],
  },
  {
    id: "clients",
    title: "7. If you are a Client or Solo User",
    body: [
      "7.1 Give your Coach and the Service honest and complete health information, including injuries, medical conditions and pregnancy. The Service and your Coach rely on what you tell them.",
      "7.2 You decide how and whether to train. Stop and get medical help if you feel unwell, dizzy, or in pain. Get a doctor’s advice before you start or change an exercise or diet programme, especially if you have a medical condition.",
      "7.3 Your agreement with your Coach is with them, not with us. Questions about price, sessions, credits or refunds for what you bought from a Coach are for that Coach (clause 12).",
    ],
  },
  {
    id: "health",
    title: "8. Health, fitness and safety",
    body: [
      "8.1 CoachFlow is not medical advice, and using it does not create a doctor–patient, dietitian–patient or similar relationship with anyone. Workout suggestions, rest and deload prompts, calorie and nutrition numbers (including estimates made by AI), safety screening questions and recommendations from a Coach or Trainer are general guidance and can be wrong or unsuitable for you.",
      "8.2 Exercise carries a risk of injury, and in rare cases serious harm. You train at your own risk. To the extent the law allows, you accept that risk and we are not responsible for injuries or losses from training, from advice by Coaches or Trainers, or from using the Service (see clause 24).",
      "8.3 The Service is not an emergency service. If you think you or someone else may be in danger or needs urgent medical help, contact your local emergency number straight away (in Singapore, 995 for an ambulance and 999 for the police).",
      "8.4 Results are never guaranteed. Progress charts, records, streaks and goals are tools, not promises.",
    ],
  },
  {
    id: "ai",
    title: "9. AI Features",
    body: [
      "9.1 Some parts of the Service use AI: reading workout notes and photos, estimating food, building and adjusting training plans, the voice assistant, the monthly AI review, smart replies and the help chat. AI makes mistakes. It can be wrong, incomplete, out of date or unsuitable for you. Always check what it gives you before you rely on it, and use your own judgement and your Coach’s.",
      "9.2 AI Features are not available to anyone under 18.",
      "9.3 To produce a result, the text, photos or spoken words you submit, and the details needed to answer, are sent to AI providers. We send only what is needed and we do not send your name where we can avoid it. How this works is described in the Privacy Policy. We do not use your Content to train our own AI models.",
      "9.4 The training plans made by an AI Feature screen for safety using the answers you give. The screening is limited and does not replace a professional’s assessment. If your answers show a risk, the plan may be gentler or limited, and you may be told to see a doctor first.",
      "9.5 The help chat answers questions about how to use CoachFlow, from our own help notes. It cannot see or change your account, take payments, give refunds or give advice on anything else. If it cannot help, it points you to our Support page.",
      "9.6 We may limit how much you can use AI Features (for example a daily limit), change them, or switch them off.",
    ],
  },
  {
    id: "trial",
    title: "10. Free trials",
    body: [
      "10.1 New Coach accounts get a 30-day free trial, and a new Gym gets a free first month, with no card needed. We may change or end trials for new accounts at any time, and we may offer longer trials as a promotion.",
      "10.2 If you subscribe during a trial, the days that are left still count: your first payment is taken when the trial ends. If you do nothing, the trial ends and the account is paused (clause 11.9) until you subscribe.",
      "10.3 AI Plans (clause 11.12) and video consults do not have a free trial.",
    ],
  },
  {
    id: "payments",
    title: "11. Paid Plans, billing and refunds",
    body: [
      "11.1 Prices and currency. Prices are in Singapore dollars (SGD) and are shown to you before you pay. The price of a Coach Plan depends on how many active clients you have. A change in your number of clients changes the price from your next renewal only; we do not make mid-month charges for it. If we are registered for GST, or another tax applies, it is added and shown at checkout. You are responsible for any other taxes that apply to you.",
      "11.2 How you pay. You pay through Stripe, our payment provider. Your card details go to Stripe; we never see or keep your full card number. By subscribing you authorise us, through Stripe, to charge your payment method each billing period until you cancel.",
      "11.3 Automatic renewal. Plans renew automatically every month at the then-current price until you cancel. Each charge covers the next month.",
      "11.4 Price changes. We may change our prices. We will give you at least 30 days’ notice, and the new price applies from your next renewal after that. If you do not accept it, cancel before it applies.",
      "11.5 Failed payments. If a payment fails, we or Stripe may try again, and we will tell you so you can update your card. If it still fails and your subscription ends, the account is paused (clause 11.9). Gyms get a 7-day grace period after a failed payment before the Gym is paused.",
      "11.6 Cancelling. You can cancel at any time. A Coach or Solo User uses Manage billing in Settings, which opens Stripe’s billing page, and a Gym Owner uses the Billing tab of the gym portal. After you cancel you keep access until the end of the period you have already paid for, and the Plan does not renew.",
      "11.7 Refunds. Payments for a Plan are not refunded for the current billing period or for any part of a period you have not used, including when you cancel part-way through or stop using the Service. We will correct billing mistakes, double charges and charges you did not authorise, and we will give refunds where the law requires them. Video consults have their own rules (clause 13). Credits, discounts and rewards are not refundable.",
      "11.8 Disputed charges. Please contact us at the address in clause 29 before you ask your bank for a chargeback, so we can fix any problem quickly. We may pause an account while a payment is disputed.",
      "11.9 When an account is paused. If a Coach’s trial or subscription ends, the Coach and the Coach’s clients are paused: they cannot use the Service until a subscription is active again. If a Gym’s plan ends, the gym portal and its Coaches are paused. Nothing is deleted when an account is paused, and everything comes back when the subscription is active again. We are not responsible for the effects of a pause on you or your clients.",
      "11.10 Gym plans. A Gym pays one flat monthly price that covers its Coaches, for up to 10 Coaches. A larger Gym agrees a price with us in writing. When a Gym is paying, a Coach in it who already pays for their own Plan is not charged again after the period they have already paid for.",
      "11.11 Coach Plans while you are in a Gym. A Coach who belongs to a paying Gym does not need their own Plan while they are in that Gym. If they leave the Gym, they need their own Plan to continue.",
      "11.12 AI Plans. Solo Users can buy the AI trainer plan, a monthly subscription that also includes the AI assistant. There is no free trial. You can cancel at any time as in clause 11.6. If you bought an older AI assistant or bundle plan, you keep it until you cancel or move to the AI trainer plan, and a change applies as shown at checkout.",
      "11.13 Add-ons. Optional extras, such as an AI assistant for Coaches or Gyms, are priced as shown when you buy them and renew monthly until you cancel. Clauses 11.2 to 11.9 apply to them.",
      "11.14 Referrals, rewards and discounts. We may offer rewards such as free days, credits or percentage discounts (for example for inviting another Coach, or for finishing the monthly AI review). They have no cash value, are limited per account, cannot be transferred, and may be changed or withdrawn. We may cancel a reward that was earned by abuse, fake accounts or breaking these Terms.",
      "11.15 Mobile apps. You buy and manage Plans on our website. Some mobile apps do not offer Plans or payments at all and say so inside the app.",
      "11.16 If we stop offering a Plan, we will tell you and you will not be charged for any period after it ends.",
    ],
  },
  {
    id: "coachpay",
    title: "12. Payments between Coaches and Clients",
    body: [
      "12.1 CoachFlow lets Coaches take payment from their clients. A Coach can use their own Stripe account (a Stripe Connect Standard account), PayNow, cash or bank transfer that they record themselves. The money for what a Client buys from a Coach goes to the Coach, not to us.",
      "12.2 We charge nothing for this and we never hold that money. We are not the seller. The Coach is the seller and is responsible for their prices, receipts, taxes, refunds, cancellations, disputes and chargebacks. Stripe’s fees for card payments are charged to the Coach by Stripe.",
      "12.3 Session packages, credits, expiry dates, late-cancel and no-show rules are set by the Coach. CoachFlow only records them and applies what the Coach set up. A credit has no cash value outside that Coach’s rules, and we are not responsible if a Coach does not deliver sessions or refuses a refund.",
      "12.4 If you pay by a link a Coach sent you (for example a parent or guardian paying for a child), the same rules apply: the payment is to the Coach.",
      "12.5 Do not use the Service to take payments for anything unlawful, or in a way that breaks Stripe’s terms. We may switch off payment features for an account where we reasonably believe they are being misused.",
    ],
  },
  {
    id: "consults",
    title: "13. Video consults",
    body: [
      "13.1 What it is. A video consult is a one-off, one-hour video call between a Solo User and a Trainer, for S$50. It is not available to anyone under 18.",
      "13.2 Booking and payment. When you book, your card is held, not charged. You are charged when a Trainer accepts, and your hour starts then. The first Trainer to accept takes the consult. If no Trainer accepts within 30 minutes, the hold is released and you are not charged.",
      "13.3 Trainers are independent. They are not our employees. What a Trainer tells you is general coaching, not medical advice (clause 8). We do not guarantee that a Trainer is available, qualified or suitable for you.",
      "13.4 How the price is shared. Of the S$50, S$35 goes to the Trainer, paid 48 hours after the consult unless it has been reported. The rest is ours, and card fees come out of it.",
      "13.5 Reports and refunds. Either of you can report a consult until the Trainer has been paid. We look at each report and decide what happens, including any refund, in good faith. Ending a consult early is not refunded. If a consult cannot take place because of a fault on our side or with our video provider, we may re-book it or refund it.",
      "13.6 The call. Calls run through our video provider, Daily. We do not record calls, and you must not record, screenshot or share a call without the other person’s clear consent. Be respectful.",
      "13.7 What the Trainer sees. A Trainer always sees your goal, your AI plan and your last few workouts for the consult. They see your health questionnaire answers only if you choose to share them.",
      "13.8 Ratings. A rating and short review you leave is shown on the Trainer’s page with your first name.",
      "13.9 Limits and blocks. There is a limit on how many consults you can request each day. We may suspend or block anyone who abuses the consult service, and Trainers who are repeatedly reported.",
    ],
  },
  {
    id: "content",
    title: "14. Your Content and the licence you give us",
    body: [
      "14.1 Your Content stays yours. Your workouts, notes, photos, messages and so on belong to you (or the person who gave them to you, such as a Client).",
      "14.2 To run the Service we need permission to use your Content. You give us a worldwide, non-exclusive, royalty-free licence to host, store, back up, copy, process, transmit and display your Content, and to send it to the Third-Party Services we use, only as needed to provide, secure, support and improve the Service for you and as described in the Privacy Policy. The licence lasts while your Content is in the Service, and ends when it is deleted, apart from backups that are removed in the normal course and anything we must keep by law.",
      "14.3 Things you choose to make public, such as a public Coach page, profile photo and reviews, can be seen by anyone with the link.",
      "14.4 You promise that you have the right to put your Content into the Service and to give us the licence above, that it does not break anyone’s rights or the law, and that you have the consent of anyone shown or named in it.",
      "14.5 We may use information about how the Service is used, in a way that does not identify you, to run, secure and improve it, and to produce statistics.",
      "14.6 If you send us feedback or ideas, you let us use them without limit and without paying you. You are not obliged to send any.",
      "14.7 Some of the exercise library, such as videos from the open wger project, is the work of others and is used under their licences (see the credits in Settings > Help). Those licences apply to that material.",
      "14.8 Please keep your own copies of anything important. You can export workouts from the Service. We take reasonable care of your Content but cannot promise that nothing will ever be lost.",
    ],
  },
  {
    id: "use",
    title: "15. Acceptable use and content standards",
    body: [
      "15.1 Use the Service lawfully, fairly and respectfully. You must not:",
      [
        "break any law or anyone’s rights, or encourage others to;",
        "use it to harass, threaten, bully, discriminate against, abuse or sexually exploit anyone, or to share hateful, violent, obscene or sexually explicit material;",
        "upload photos or videos of anyone without their consent, or anything involving a person under 18 that is not appropriate for coaching;",
        "post false, misleading or deceptive information, impersonate anyone, or pretend to be a qualified professional when you are not;",
        "send spam or unsolicited promotions through the Service, or use it to advertise something unrelated to coaching;",
        "try to get into accounts, systems or data that are not yours, test our security without our written permission, or interfere with, overload or disrupt the Service or its security;",
        "use bots, scrapers or automated tools to collect data from the Service, or sign up with someone else’s details or a throwaway email address;",
        "upload viruses, malicious code or anything that could damage the Service or other people’s devices;",
        "copy, resell, sub-license, reverse engineer or build a competing product from the Service, except where the law allows it;",
        "use the Service to give medical, legal or financial advice you are not qualified to give;",
        "avoid or misuse limits, trials, rewards or referrals, for example with fake accounts;",
        "help or allow anyone else to do any of the above.",
      ],
      "15.2 We do not routinely read your Content. We may look at it, remove it, or restrict an account if we reasonably need to, for example after a report, to keep people safe, to protect the Service, or to comply with the law. We may also tell the authorities or a rights-holder about unlawful use.",
    ],
  },
  {
    id: "ip",
    title: "16. Our rights",
    body: [
      "16.1 The Service, including its software, design, text, exercise library, branding and the CoachFlow name and logo, belongs to us or our licensors and is protected by intellectual property laws. Open-source components keep their own licences.",
      "16.2 While you follow these Terms, we give you a personal, non-exclusive, non-transferable, revocable licence to use the Service for its intended purpose. We keep all other rights.",
      "16.3 You may not use our name, logo or other marks without our written permission.",
    ],
  },
  {
    id: "copyright",
    title: "17. Copyright and content complaints",
    body: [
      `17.1 If you believe something in the Service infringes your copyright or other rights, email ${C} with: what the material is, where it is in the Service (a link if you can), why you believe it infringes your rights, your contact details, and a statement that you are the rights-holder or are authorised to act for them and that what you say is accurate.`,
      "17.2 We may remove or disable access to the material while we look into it and may tell the person who posted it. If you believe material was removed by mistake, tell us and explain why, and we will look again.",
      "17.3 We may close the accounts of people who repeatedly infringe the rights of others.",
    ],
  },
  {
    id: "thirdparty",
    title: "18. Third-Party Services and links",
    body: [
      "18.1 The Service uses Third-Party Services, for example Stripe (payments), Daily (video calls), Google Maps (places), Google and Facebook (sign-in), email and hosting providers, and AI providers. Their own terms and privacy policies apply to what you do with them, and we do not control them.",
      "18.2 We are not responsible for Third-Party Services, for their availability, or for what they do. If one fails, changes or ends, parts of the Service may stop working.",
      "18.3 The Service may link to other websites. Links are for convenience and we are not responsible for those sites.",
    ],
  },
  {
    id: "apps",
    title: "19. Mobile apps",
    body: [
      "19.1 If you get a CoachFlow app from the Apple App Store or Google Play, you must also follow the store’s terms. These Terms are between you and us only. Apple and Google are not parties to them and have no duty to give you support or maintenance for the app.",
      "19.2 Apple and Google are not responsible for any claim about the app, including product liability, failure to meet legal requirements, or intellectual property claims. Those are matters between you and us. If the app fails to meet a warranty, you may tell the store, which may refund the price you paid for the app (if any), and otherwise has no warranty duty for it.",
      "19.3 For iPhone and iPad apps, Apple and its subsidiaries are third-party beneficiaries of these Terms and may enforce them against you. You promise that you are not in a country under a US government embargo and not on a US government list of restricted parties.",
      "19.4 We give you a limited licence to use the app on devices you own or control, as the store’s rules allow.",
    ],
  },
  {
    id: "service",
    title: "20. Availability, changes and offline use",
    body: [
      "20.1 We work to keep the Service running, but we do not promise it will always be available, error-free or secure. It may be unavailable for maintenance, updates, problems with our providers, or events outside our control.",
      "20.2 We may add, change, limit or remove features, and some features may be labelled as new or in testing. If we remove a feature you pay for, clause 11.16 applies.",
      "20.3 Some parts of the Service work without an internet connection and send what you did when you are back online. Until then, your changes are only on your device, and if you clear its data, switch accounts or lose the device before it syncs, they may be lost. Reconnect regularly.",
    ],
  },
  {
    id: "support",
    title: "21. Support",
    body: [
      "21.1 You can contact us through the Support page, by email, or through the help chat. We usually reply to support messages within two working days, but we do not promise a response time.",
      "21.2 Please do not send passwords, card numbers or identity numbers to support or in the help chat.",
    ],
  },
  {
    id: "ending",
    title: "22. Ending your account and suspension",
    body: [
      "22.1 You can stop using CoachFlow at any time. You can delete your account yourself in Settings (see Profile) or by following the steps on the Delete account page. Cancel any Plan first so you are not charged again (clause 11.6); deleting your account also ends your subscriptions. Deleting an account deletes your Content and information as described in the Privacy Policy, apart from anything we must keep by law. It cannot be undone.",
      "22.2 We may suspend, limit or close an account, or remove Content, immediately and without notice, if we reasonably believe that you have broken these Terms, that your use is unlawful or puts anyone at risk, that someone else is using your account, or that you have not paid what you owe. Where we reasonably can, we will tell you why and give you a chance to fix it.",
      "22.3 We may stop providing the Service, or any part of it, with reasonable notice where we can give it.",
      "22.4 When an account ends, your right to use the Service ends. Clauses that by their nature should continue (including 8, 11.7, 14, 16, 23 to 26 and 28) continue after the account ends.",
    ],
  },
  {
    id: "disclaimers",
    title: "23. What we do not promise",
    body: [
      "23.1 We provide the Service “as is” and “as available”. To the fullest extent the law allows, we do not give any promise or warranty, express or implied, including that the Service will meet your needs, will be accurate, reliable, uninterrupted, secure or free of errors, or that any Coach, Trainer, plan, AI output, estimate or recommendation is suitable for you.",
      "23.2 We do not promise that Content, including information from Coaches, Trainers, Gyms, other users or AI, is accurate or safe. You rely on it at your own risk.",
      "23.3 Nothing in these Terms removes rights you have by law that cannot be excluded, including under Singapore’s consumer protection laws.",
    ],
  },
  {
    id: "liability",
    title: "24. Our liability",
    body: [
      "24.1 Nothing in these Terms limits or excludes liability that cannot be limited or excluded by law, including liability for death or personal injury caused by our negligence, for fraud or fraudulent misrepresentation, or for anything else that the law does not allow us to limit.",
      "24.2 Subject to clause 24.1, and to the fullest extent the law allows, we are not liable for any indirect, incidental, special or consequential loss, or for loss of profits, income, business, clients, goodwill, savings, data or opportunity, however it arises, even if we were told it might happen.",
      "24.3 Subject to clause 24.1, and to the fullest extent the law allows, our total liability to you for all claims connected with the Service or these Terms is limited to the greater of (a) the total fees you paid us in the 12 months before the event that gave rise to the claim, and (b) S$100.",
      "24.4 Subject to clause 24.1, we are not responsible for injury, loss or damage that comes from training, from the advice, plans or sessions of any Coach, Trainer, Gym or other user, from AI outputs, from payment arrangements between you and a Coach, or from Third-Party Services.",
      "24.5 These limits apply whether the claim is in contract, tort (including negligence), under statute or otherwise. Where the law requires a limit to be reasonable, the parties agree that it is.",
    ],
  },
  {
    id: "indemnity",
    title: "25. What you owe us if you cause a claim",
    body: [
      "25.1 To the extent the law allows, you agree to pay for and defend us (and our owners, staff and providers) against any claim, loss, cost or expense (including reasonable legal fees) brought by someone else, or caused by you, that arises from: your Content; your breach of these Terms or the law; your misuse of the Service; and, if you are a Coach, Trainer or Gym, the advice, sessions, plans and services you give and your dealings with your clients.",
      "25.2 We will tell you promptly about any claim, let you control the defence if you ask and it is reasonable (we may take part at our own cost), and you will not settle anything that admits fault on our part without our written agreement.",
    ],
  },
  {
    id: "disputes",
    title: "26. Disputes and governing law",
    body: [
      `26.1 Talk to us first. If you have a complaint or dispute about the Service or these Terms, email ${C} with the details and what you would like us to do. Both sides will try in good faith to settle it within 30 days of that email.`,
      "26.2 Governing law. These Terms, and any dispute about them or the Service, are governed by the laws of Singapore.",
      "26.3 Courts. If a dispute is not settled within the 30 days, either side may take it to the courts of Singapore, which have jurisdiction over it. Either side may ask a court at any time for urgent relief to protect its rights. Nothing here stops you from using a regulator or consumer body, or from using any right you have by law.",
      "26.4 Disputes with a Coach, Trainer, Gym or another user are between you and them. We are not a party and are not responsible for resolving them, though you may report conduct to us.",
    ],
  },
  {
    id: "data",
    title: "27. Personal information and messages from us",
    body: [
      "27.1 Our Privacy Policy explains what personal information we collect and why, who sees it, how we protect it, and the rights you have, including under Singapore’s Personal Data Protection Act.",
      "27.2 By using the Service you agree that we may contact you electronically (by email, in the app or by notification) about your account, your Plan, security, changes to these Terms and the Service. We will not send you marketing messages unless you agreed to them, and you can opt out of those at any time. You cannot opt out of messages we need to send you about your account.",
      "27.3 Notices to you may be given by email to the address on your account or in the app. Notices to us should be sent to the contact in clause 29.",
    ],
  },
  {
    id: "general",
    title: "28. General",
    body: [
      "28.1 Whole agreement. These Terms and the Privacy Policy (and any extra terms that apply under clause 3.4) are the whole agreement between you and us about the Service and replace anything agreed earlier about it.",
      "28.2 If a part is invalid. If any part of these Terms is found invalid or unenforceable, the rest still applies, and that part will be replaced by the closest valid one.",
      "28.3 No waiver. If we do not enforce a right straight away, we do not give it up.",
      "28.4 Transfers. You may not transfer your rights or duties under these Terms. We may transfer ours to a company that takes over the Service, for example when we register a company, merge or are acquired, and we will tell you if that happens.",
      "28.5 Third parties. A person who is not a party to these Terms has no right under the Contracts (Rights of Third Parties) Act 2001 of Singapore to enforce any of them, except where clause 19.3 says Apple may.",
      "28.6 Events beyond our control. We are not liable for any delay or failure caused by something outside our reasonable control, such as a failure of the internet, power, a Third-Party Service or a hosting provider, a cyber-attack, a natural disaster, a pandemic, war, or a government action.",
      "28.7 Where the Service is offered. We run the Service from Singapore and it is designed for people in Singapore. You can use it from elsewhere, but you are responsible for following your local laws, and we do not promise that it suits, or is lawful, outside Singapore.",
      "28.8 Reading these Terms. Headings are only for convenience. “Including” means “including without limit”. These Terms are in English, and if they are translated, the English version applies.",
    ],
  },
  {
    id: "contact",
    title: "29. Contact",
    body: [`Questions, complaints, copyright notices and legal notices: ${C}. You can also use the Support page. When our company registration is complete, our registered name and address will be added here.`],
  },
];
