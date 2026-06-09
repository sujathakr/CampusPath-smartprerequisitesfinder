/**
 * data.js — CampusPath seed data
 */

const INITIAL_COURSES = [
  { id: 'MATH101', name: 'Calculus I',                    credits: 4, diff: 'Easy',   prereqs: [],                           seats: 40, enrolled: 12 },
  { id: 'CS101',   name: 'Intro to Programming',          credits: 3, diff: 'Easy',   prereqs: [],                           seats: 50, enrolled: 18 },
  { id: 'MATH201', name: 'Calculus II',                   credits: 4, diff: 'Medium', prereqs: ['MATH101'],                  seats: 35, enrolled: 10 },
  { id: 'CS201',   name: 'Data Structures',               credits: 4, diff: 'Medium', prereqs: ['CS101'],                    seats: 35, enrolled: 20 },
  { id: 'MATH301', name: 'Discrete Mathematics',          credits: 3, diff: 'Medium', prereqs: ['MATH101'],                  seats: 30, enrolled: 15 },
  { id: 'CS301',   name: 'Algorithms',                    credits: 4, diff: 'Hard',   prereqs: ['CS201', 'MATH301'],         seats: 30, enrolled: 25 },
  { id: 'CS302',   name: 'Operating Systems',             credits: 4, diff: 'Hard',   prereqs: ['CS201'],                    seats: 28, enrolled: 22 },
  { id: 'CS303',   name: 'Database Systems',              credits: 3, diff: 'Medium', prereqs: ['CS201'],                    seats: 32, enrolled: 14 },
  { id: 'CS304',   name: 'Computer Networks',             credits: 3, diff: 'Medium', prereqs: ['CS201'],                    seats: 30, enrolled: 16 },
  { id: 'CS401',   name: 'Machine Learning',              credits: 4, diff: 'Hard',   prereqs: ['CS301', 'MATH201'],         seats: 25, enrolled: 20 },
  { id: 'CS402',   name: 'Compiler Design',               credits: 4, diff: 'Hard',   prereqs: ['CS301'],                    seats: 22, enrolled: 18 },
  { id: 'CS403',   name: 'Distributed Systems',           credits: 3, diff: 'Hard',   prereqs: ['CS302', 'CS304'],           seats: 20, enrolled: 17 },
  { id: 'CS404',   name: 'Software Engineering',          credits: 3, diff: 'Medium', prereqs: ['CS303'],                    seats: 35, enrolled: 12 },
  { id: 'CS405',   name: 'Computer Vision',               credits: 3, diff: 'Hard',   prereqs: ['CS401'],                    seats: 18, enrolled: 14 },
  { id: 'CS406',   name: 'Natural Language Processing',   credits: 3, diff: 'Hard',   prereqs: ['CS401'],                    seats: 18, enrolled: 12 },
  { id: 'CS407',   name: 'Cloud Computing',               credits: 3, diff: 'Medium', prereqs: ['CS302', 'CS304'],           seats: 30, enrolled: 10 },
  { id: 'CS408',   name: 'Cybersecurity',                 credits: 3, diff: 'Medium', prereqs: ['CS302'],                    seats: 28, enrolled: 15 },
  { id: 'CS409',   name: 'Deep Learning',                 credits: 4, diff: 'Hard',   prereqs: ['CS401', 'MATH201'],         seats: 20, enrolled: 16 },
  { id: 'CS410',   name: 'Parallel Computing',            credits: 3, diff: 'Hard',   prereqs: ['CS302'],                    seats: 22, enrolled:  8 },
  { id: 'MATH401', name: 'Linear Algebra',                credits: 3, diff: 'Medium', prereqs: ['MATH201'],                  seats: 30, enrolled: 11 },
  { id: 'MATH402', name: 'Probability & Statistics',      credits: 3, diff: 'Medium', prereqs: ['MATH201'],                  seats: 30, enrolled: 13 },
  { id: 'CS411',   name: 'Capstone Project',              credits: 6, diff: 'Hard',   prereqs: ['CS401', 'CS402', 'CS404'],  seats: 15, enrolled: 10 },
];

const INITIAL_USERS = {
  'STU2024001': {
    name: 'Arjun Sharma',
    pw: 'pass123',
    completed: ['MATH101', 'CS101', 'MATH201', 'CS201', 'MATH301'],
    current:   ['CS301', 'CS302'],
  },
  'STU2024002': {
    name: 'Priya Mehta',
    pw: 'pass456',
    completed: ['MATH101', 'CS101', 'CS201'],
    current:   ['MATH201', 'MATH301'],
  },
  'STU2024003': {
    name: 'Rohit Nair',
    pw: 'pass789',
    completed: ['MATH101', 'CS101', 'MATH201', 'CS201', 'MATH301', 'CS301', 'CS302', 'CS303', 'CS304'],
    current:   ['CS401', 'CS402'],
  },
};

let courses     = JSON.parse(JSON.stringify(INITIAL_COURSES));
let users       = JSON.parse(JSON.stringify(INITIAL_USERS));
let currentUser = null;