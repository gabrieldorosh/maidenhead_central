import type { StaticImageData } from 'next/image';

import acceptAnyway from './pictures/accept-anyway.jpg';
import accept from './pictures/accept.jpg';
import addBooking from './pictures/add-booking.jpg';
import airbnb from './pictures/airbnb.jpg';
import awaiting from './pictures/awaiting.jpg';
import blockDates from './pictures/block-dates.jpg';
import calendar from './pictures/calendar.jpg';
import cancel from './pictures/cancel.jpg';
import checkIn from './pictures/check-in.jpg';
import cleaning from './pictures/cleaning.jpg';
import computer from './pictures/computer.jpg';
import doorCode from './pictures/door-code.jpg';
import homes from './pictures/homes.jpg';
import loginCode from './pictures/login-code.jpg';
import manage from './pictures/manage.jpg';
import menu from './pictures/menu.jpg';
import requests from './pictures/requests.jpg';
import team from './pictures/team.jpg';
import visibility from './pictures/visibility.jpg';

// The words and pictures of the host guide (#93). **Bold** marks button names;
// a page's name in bold becomes a link to it. The pictures show made-up guests.

export type Block =
    | string
    | { heading: string }
    | { steps: string[] }
    | { pictures: { image: StaticImageData; caption: string }[] }
    | { columns: [string, string]; rows: [string, string][] };

export const GUIDE: { title: string; blocks: Block[] }[] = [
    {
        title: 'Your part in each booking',
        blocks: [
            {
                steps: [
                    '**Accept or decline** the request when the email arrives.',
                    '**Mark it as paid** when the money reaches your bank.',
                    '**Check the lockbox** is set to the code shown on the booking.',
                ],
            },
            'The website sends the guest every email and blocks the dates for you.',
        ],
    },
    {
        title: 'Find your way around',
        blocks: [
            "Your pages are in the menu in the top right. On a phone they're also in a row under the logo, which you can swipe. On a computer they're down the left.",
            { pictures: [{ image: menu, caption: 'The menu on a phone' }] },
            { pictures: [{ image: computer, caption: 'The same pages on a computer' }] },
            'The number next to **Bookings** is how many requests are waiting for your answer.',
        ],
    },
    {
        title: 'Answer a request',
        blocks: [
            "A guest who sends a request hasn't booked or paid yet. You get an email, and the request appears at the top of **Bookings** under **Waiting for you**.",
            { pictures: [{ image: requests, caption: 'A request waiting for an answer' }] },
            "Tap the guest's email address or phone number if you want to ask something first.",
            '**To say yes,** tap **Accept**. You can add a message, for example to answer their question. Then tap **Accept** again. The dates are blocked, and the guest is emailed your bank details and a reference to pay with.',
            '**To say no,** tap **Decline**. You can add a message, such as other dates that are free. The guest gets an email.',
            { pictures: [{ image: accept, caption: 'Accepting a request' }, { image: acceptAnyway, caption: "If Airbnb can't be checked" }] },
            "The website checks Airbnb when you accept. If it can't reach Airbnb, you'll see the yellow message above. Look at your Airbnb calendar yourself, and only tap **Accept anyway** if the dates are free.",
            "The website tells guests how quickly you usually answer, worked out from recent requests. Practice bookings from your own email address aren't counted. For any other, open the booking and tick **Practice booking**.",
            "If two guests ask for the same dates, you can only accept one. Decline the other so they aren't left waiting.",
        ],
    },
    {
        title: 'Mark a booking as paid',
        blocks: [
            'Accepted bookings are listed by month under **Upcoming**. Tap one to open it.',
            { pictures: [{ image: awaiting, caption: 'A booking waiting for payment' }] },
            'Look in your bank for a payment with the reference shown next to **Ref**. When it has arrived, tap **Mark as paid**. The guest is emailed a receipt with the address and directions.',
            "Guests have 3 days to pay. If they're late you get an email, but the booking stays until you cancel it. Check your bank, then contact the guest.",
            'If you marked the wrong booking, open it and tap **Mark as not paid**. The receipt will already have been sent, so let the guest know.',
        ],
    },
    {
        title: 'Set the door code',
        blocks: [
            "Each booking has a **Door code** line. If you don't set a new code, the guest gets the same one as the last website guest at that home, so the lockbox can stay as it is.",
            'To change it, tap **Change**. Type your own code and tap **Save**, or tap **Random code**. Then set the lockbox to match.',
            { pictures: [{ image: doorCode, caption: 'Changing the code' }] },
            "If the home has never had a code, you'll see a **Generate door code** button once the booking is paid.",
            'You get a reminder email the day before check-in, with the code to set.',
            "The guest gets their code **30 minutes before check-in**. It's only sent if the booking is marked as paid and has a code.",
            "To give guests a number to call if they can't get in, open **Team** and fill in **Number to call on arrival**. It goes in the emails they get 8 days before and 30 minutes before check-in.",
        ],
    },
    {
        title: 'Emails guests get',
        blocks: [
            'These all send by themselves.',
            {
                columns: ['When', 'What the guest gets'],
                rows: [
                    ['They send a request', "Confirmation that you've received it"],
                    ['You accept', 'Your bank details and their reference'],
                    ['You mark it as paid', 'Receipt, address, directions and house rules'],
                    ['8 days before check-in', 'The address and directions again'],
                    ['30 minutes before check-in', 'Door code and Wi-Fi'],
                    ['Evening before check-out', 'Check-out time and what to do before leaving'],
                    ['After check-out', 'A thank you, with a link to leave a review'],
                ],
            },
            "If they book less than 8 days ahead, they don't get the 8-day email, because the receipt has the same details. When a guest replies to an email about their stay, it comes to you.",
        ],
    },
    {
        title: 'Change the dates of a booking',
        blocks: [
            "When a guest asks to move their stay, open the booking in **Bookings** and tap **Change dates**. Pick the new dates and the day they asked. You'll see straight away if the dates are free and what it means for the price.",
            {
                columns: ['The new dates', 'What happens'],
                rows: [
                    ['Cost more', 'The guest is asked to pay the difference. Mark it as paid when it arrives'],
                    ['Cost less, and they could still cancel for a full refund', 'You pay back the difference'],
                    ['Cost less, but later than that', 'The price stays the same'],
                ],
            },
            "Guests can move once, if they ask at least 1 month before check-in. You can still agree to a later or second move, and the website reminds you that you don't have to.",
            "Moving a stay never gets the guest a bigger refund. If they cancel afterwards, the website works it out from the day they asked to move.",
            "The guest is emailed and the old dates open up again. If you blocked the old dates on Airbnb yourself, open them there and **block the new ones**.",
        ],
    },
    {
        title: 'Cancel a booking',
        blocks: [
            "Open the booking and tap **Cancel booking** at the bottom. If the guest has paid, choose who is cancelling. If it's the guest, also pick the day they asked. The website then shows how much to refund.",
            { pictures: [{ image: cancel, caption: 'Cancelling a paid booking' }] },
            {
                columns: ['Who cancels, and when', 'Refund'],
                rows: [
                    ['Guest, within 24 hours of their payment being confirmed, if that was 7 days or more before check-in', 'All of it'],
                    ['Guest, 6 weeks or more before check-in', 'All of it'],
                    ['Guest, between 1 month and 6 weeks before', 'Half'],
                    ['Guest, less than 1 month before', 'Nothing'],
                    ['You, at any time', 'All of it'],
                ],
            },
            "The website counts all of the day after you marked it as paid as within 24 hours, because it only knows the day the guest asked.",
            "The guest is emailed and the dates open up again. The website doesn't move any money, so **send the refund from your bank yourself, within 14 days**. That's what the guest's email promises.",
            'Airbnb bookings can only be cancelled on Airbnb.',
        ],
    },
    {
        title: 'See and block dates',
        blocks: [
            '**Calendar** shows every home, month by month. Blue is a website booking, red is Airbnb, green is a booking you added, and grey is blocked.',
            { pictures: [{ image: calendar, caption: 'The calendar' }] },
            'To close dates, for example for repairs, open **Homes**, tap **Manage listing** on the home, then **Block dates**. Fill in the first night and the day it opens again. To keep the dates open on Airbnb, tick **Only block on this website**.',
            "To add a booking someone made by phone, use **Add a booking** in the same place. The website doesn't email these guests, so send them the details yourself.",
            { pictures: [{ image: blockDates, caption: 'Blocking dates' }, { image: addBooking, caption: 'Adding a phone booking' }] },
        ],
    },
    {
        title: 'Change a home',
        blocks: [
            'Open **Homes** and tap **Manage listing**. The row of buttons near the top jumps to each part. Swipe it to see them all.',
            { pictures: [{ image: homes, caption: 'Your homes' }, { image: manage, caption: 'Inside one home' }] },
            {
                columns: ['Button', 'What you change there'],
                rows: [
                    ['**Photos**', 'Add, remove and reorder photos'],
                    ['**Details and price**', 'Name, description, price, minimum stay, cleaning fee and extra guest fee'],
                    ['**Rooms and access**', 'Beds and bathrooms, how many beds are made up, and steps or ramps'],
                    ['**What it has**', 'Wi-Fi, parking, washing machine, alarms and so on'],
                    ['**Extras**', 'Things guests can add, such as a cot'],
                    ['**Discounts**', 'Offers, such as money off a week'],
                    ['**Reviews**', 'What guests wrote'],
                    ['**Visibility**', 'Show or hide the home'],
                    ['**Calendars**', 'The Airbnb links'],
                    ['**Block dates**', 'Close dates or add a phone booking'],
                    ['**Check-in details**', 'Address, times, Wi-Fi, directions and house rules'],
                    ['**Host**', 'The name and photo guests see'],
                ],
            },
            'Tap the save button in the part you changed. A new price only affects new requests.',
            { heading: 'Hide a home' },
            { pictures: [{ image: visibility, caption: 'Visibility' }] },
            "Choose **Hidden** to take a home off the website for a while, or **Archived** once it's sold. It changes as soon as you tap, and nothing is lost.",
            "Don't use **Delete listing**. It removes the home and its bookings for good.",
            { heading: 'Check-in details' },
            { pictures: [{ image: checkIn, caption: 'Check-in details' }] },
            "These go into the emails guests get, so keep them up to date, especially if the Wi-Fi password changes. House rules, pets and charges also show on the home's page. The address and Wi-Fi never do.",
            'In **House rules**, write one rule per line. Start a line with ## to make it a heading. Anything that costs money goes under **Charges**, which guests see as a table.',
            { heading: 'A room that costs extra' },
            "Under **Rooms and access**, tick **Costs extra** on the room. Then add it under **Extras** with the same name and its price, so guests can choose it when they book. Don't count it in **Bedrooms** or **Bathrooms**.",
        ],
    },
    {
        title: 'Keep Airbnb in step',
        blocks: [
            'The website and Airbnb tell each other which dates are taken. Each home needs two links, set up once under **Calendars**.',
            { pictures: [{ image: airbnb, caption: 'Airbnb links' }] },
            '**Airbnb to the website.** Copy the calendar export link from Airbnb, paste it into **Calendar link**, tap **Save**, then **Sync now**.',
            '**The website to Airbnb.** Tap **Create export link**, then **Copy link**. Paste it into Airbnb where it lets you import a calendar.',
            'The website checks Airbnb about every half hour. Airbnb only checks the website every few hours, so **after you accept a booking, block those dates on Airbnb yourself**. That stops someone booking the same nights there first.',
            'If a home is ever booked twice, you get an email. Both bookings stand until you cancel one.',
            'Keep both links private.',
        ],
    },
    {
        title: 'Cleaners',
        blocks: [
            "**Cleaning** lists every clean for the next 60 days. There's one on each check-out day, and one a week during stays longer than a week.",
            { pictures: [{ image: cleaning, caption: 'The cleaning schedule' }, { image: team, caption: 'Adding a cleaner' }] },
            '**Add a cleaner.** Ask them to create an account on the website and tap the link in the email they get. Then open **Team**, enter their email address, choose **Cleaner** and tick their homes. Fill in **Usual pay for a clean**, then tap **Save team member**.',
            '**Give them cleans.** On **Cleaning**, pick a cleaner for each one and add a note if you need to. It saves by itself.',
            "**Set their pay.** Each clean fills in the cleaner's usual pay. To pay a different amount for one clean, change **Pay (£)** on it. To change it after the clean, look under **Past**.",
            "To change someone's usual pay, open **Team** and tap **Edit** next to their name. Cleans already done keep the old amount.",
            'This is only a record, so pay your cleaners yourself as you do now.',
            "**Tell them.** Choose the cleaner and the period at the top and tap **Email their cleans**. After that, they're emailed in the evening if one of their cleans changes.",
            "Cleaners can log in to see their own cleans, and any that nobody has been given yet. They can't see their pay, guests, prices or door codes.",
            'An **Admin** can do everything in this guide, so only add people you trust.',
        ],
    },
    {
        title: 'Earnings and analytics',
        blocks: [
            "**Earnings** shows what came in each month, and what your cleaners are due. Airbnb stays count as nights only, because Airbnb doesn't share its prices. The service fee is an estimate of 5.5% of website bookings.",
            '**Analytics** has two tabs. **Website** shows how many people visit, where they come from and how far they get towards booking. **Bookings** shows how the homes are doing this year and last year, and how full the next three months are.',
            'Arrows show what has gone up or down since the period before. “pts” means percentage points: 2% rising to 3% is 1 pt up.',
            "Your own visits aren't counted while you're logged in. Some browsers block counting, so treat visitor numbers as a close guide.",
        ],
    },
    {
        title: 'Log in',
        blocks: [
            'Go to **www.maidenheadcentral.com**, tap the button in the top right and choose **Log in**. Enter your email address and password.',
            "You'll then be emailed a 6-digit code. Type it in and tap **Log in**. The code lasts 10 minutes. If it doesn't arrive, check your spam folder, then tap **Send a new code**.",
            { pictures: [{ image: loginCode, caption: 'The login code' }] },
            "If you use **Continue with Google** instead, you won't be asked for a code.",
            "If you've forgotten your password, tap **Forgot your password?** on the log in screen.",
        ],
    },
    {
        title: 'If something looks wrong',
        blocks: [
            {
                columns: ['Problem', 'What to do'],
                rows: [
                    ["A guest didn't get their door code", "Open the booking and check it's marked as paid and has a code. Then tap **Send now** or **Resend**, or phone them with it."],
                    ['A home says **Calendar sync failing**', 'Open **Manage listing**, then **Calendars**, and tap **Sync now**. If it still fails, tell Gabe.'],
                    ["You get an email about a log in that wasn't you", 'Use the button in that email to reset your password.'],
                    ["You're emailed a login code you didn't ask for", "Someone may know your password. Don't share the code. Change your password with **Forgot your password?** on the log in screen."],
                    ["You aren't getting booking emails", 'Check your spam folder. Then check your address is listed on **Team**, under **Booking request emails**.'],
                ],
            },
            'For anything else, ask Gabe.',
        ],
    },
];
