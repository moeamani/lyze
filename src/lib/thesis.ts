import { buildForm, questionRowSchema } from "@/lib/create/form";
import { formDocSchema } from "@/lib/forms/schema";
import {
  guideQuestion,
  newSectionId,
  type GuideDoc,
} from "@/lib/interviews/guide";

export const THESIS_TITLE = "LMS design and cognitive load — Amani thesis";
export const THESIS_DESCRIPTION =
  "Collection instruments from Mohamad Amani's thesis, Evaluating the Impact of Learning Management System Design on Technophobia: Insights from Iranian EFL Teachers and Learners. TTQ omitted at the researcher's request. English source instruments; review language and consent before publishing. No participant data is prefilled.";
export type ThesisRole = "teacher" | "learner";

const DESIGN: [string, string][] = [
  ["NC1", "I can easily find the course materials I need in the LMS."],
  ["NC2", "The menus and links in the LMS show clearly where they lead."],
  ["NC3", "I can reach the pages I use most often in a few clicks."],
  ["NC4", "I rarely get lost when moving between different parts of the LMS."],
  ["VO1", "The pages of the LMS are clearly organized."],
  ["VO2", "Important information stands out on the screen."],
  [
    "VO3",
    "Text, buttons, and icons are easy to read and recognize, including on my phone.",
  ],
  ["VO4", "The pages of the LMS are so crowded that I find it hard to focus."],
  [
    "FV1",
    "After I submit or upload something, the LMS clearly confirms that it worked.",
  ],
  [
    "FV2",
    "The LMS shows clearly the status of my tasks (for example, submitted, graded, or overdue).",
  ],
  [
    "FV3",
    "When something goes wrong, the LMS tells me what happened in words I understand.",
  ],
  ["FV4", "I can easily see deadlines, grades, and new feedback."],
  [
    "CO1",
    "Buttons and icons that do the same thing look the same throughout the LMS.",
  ],
  ["CO2", "Different courses in the LMS are organized in the same way."],
  [
    "AC",
    "To show that you are reading carefully, please choose “agree” for this statement.",
  ],
  ["CO3", "The words and labels used in the LMS are consistent."],
  [
    "CO4",
    "Once I learn how to do something in one part of the LMS, I can do it the same way elsewhere.",
  ],
  ["UC1", "I can undo or correct my actions in the LMS if I make a mistake."],
  [
    "UC2",
    "The LMS asks me to confirm before doing something that cannot be reversed.",
  ],
  ["UC3", "I feel in control of what happens when I use the LMS."],
  ["UC4", "The LMS sometimes does things I did not expect or intend."],
];
const AGREEMENT = [
  "Strongly disagree",
  "Disagree",
  "Neither agree nor disagree",
  "Agree",
  "Strongly agree",
];

export function thesisSurvey(role: ThesisRole) {
  const row = (page: string, type: string, question: string, extra = {}) =>
    questionRowSchema.parse({ page, type, question, required: true, ...extra });
  const rows = [
    row(
      "Consent",
      "yes_no",
      "I have read the information above, I am 18 years of age or older, and I agree to take part.",
    ),
    row("Background", "single_choice", "Gender", {
      options: ["Female", "Male", "Prefer not to say"],
    }),
    row("Background", "number", "Age (years)", { min: 18, max: 120 }),
    row("Background", "single_choice", "Where do you teach or study?", {
      options: ["University", "Private language institute"],
    }),
    role === "teacher"
      ? row("Background", "number", "Years of English teaching experience", {
          min: 0,
          max: 100,
        })
      : row("Background", "short_text", "Current program and level"),
    row("Background", "short_text", "Name of the LMS you use most often"),
    row(
      "Background",
      "number",
      "For how many semesters have you used this LMS?",
      { min: 0, max: 200 },
    ),
    row("Background", "single_choice", "How often do you use it?", {
      options: [
        "Less than once a week",
        "Once a week",
        "Two or three times a week",
        "Four to six times a week",
        "Every day",
      ],
    }),
    row(
      "Background",
      "single_choice",
      "How would you rate your own digital literacy, that is, your ability to use digital tools for study or work?",
      { options: ["Very low", "Low", "Moderate", "High", "Very high"] },
    ),
    ...DESIGN.map(([code, text]) =>
      row(
        "LMS design quality",
        "likert",
        role === "teacher" && code === "FV2"
          ? "The LMS shows clearly the status of assignments and submissions."
          : text,
        { options: AGREEMENT },
      ),
    ),
    ...[
      "The way information is presented in the LMS is unclear.",
      "The menus, labels, and instructions in the LMS are confusing.",
      "The way the LMS is organized makes simple tasks harder than they should be.",
      "Finding course materials",
      role === "teacher"
        ? "Collecting and opening learners' submissions"
        : "Submitting an assignment",
      role === "teacher"
        ? "Giving feedback or grades"
        : "Finding feedback or grades",
    ].map((question, i) =>
      row("Perceived cognitive load", "number", question, {
        min: 0,
        max: 10,
        description:
          i < 3
            ? "How much do you agree? 0 = not at all, 10 = completely."
            : "How much mental effort does this task usually take? 0 = very, very low effort, 10 = very, very high effort.",
      }),
    ),
    row(
      "Follow-up",
      "yes_no",
      "Would you be willing to take part in a follow-up interview of about one hour?",
      {
        required: false,
        description:
          "Contact details are collected separately by the researcher.",
      },
    ),
  ];
  const doc = buildForm(`LMS design and cognitive load — ${role}s`, rows);
  doc.description =
    "Mohamad Amani, Shahid Beheshti University. You are invited to answer questions about the design of your LMS and the effort common LMS tasks require. Participation is voluntary. You may stop at any time without affecting your work, studies, or grades. This survey does not ask for your name. Individual answers are not shared with your institution. Follow-up interviews are optional and require separate consent. Ask the researcher any questions before taking part.";
  doc.pages[0]!.description = doc.description;
  const consent = doc.pages[0]!.questions[0]!;
  consent.id = "consent";
  doc.logic = [
    {
      id: "declined",
      when: {
        match: "all",
        conditions: [
          { questionId: consent.id, operator: "equals", value: false },
        ],
      },
      action: "end_form",
      screenOut: true,
      message: "You have declined participation. Thank you.",
    },
  ];
  const design = doc.pages.find((p) => p.title === "LMS design quality")!;
  design.questions.forEach((q, i) => {
    q.id = DESIGN[i]![0];
  });
  const load = doc.pages.find((p) => p.title === "Perceived cognitive load")!;
  load.questions.forEach((q, i) => {
    q.id = `CL${i + 1}`;
    if (q.type === "number") q.config.integer = true;
  });
  return formDocSchema.parse(doc);
}

export const WALKTHROUGH_TASKS = {
  learner: [
    "Find the materials for the current week of one of your courses.",
    "Submit the practice file provided to a practice assignment, and check that it has been received.",
    "Find the feedback or grade your teacher gave on an earlier piece of work.",
    "Open a recorded session, or show me how you would join a live session.",
  ],
  teacher: [
    "Upload the practice file provided to a course page.",
    "Open the list of submissions for an assignment.",
    "Give written feedback or a grade on one practice submission.",
    "Start or schedule a live session.",
  ],
};

export function thesisGuide(role: ThesisRole): GuideDoc {
  const teacher = role === "teacher";
  const questions = [
    teacher
      ? "Tell me about a typical week of teaching with the LMS. What do you use it for?"
      : "Tell me about how you use the LMS in a typical week.",
    "Think of a recent time when using the LMS made you feel stressed, confused, or worried. What happened?",
    "Which parts of the LMS do you find easiest to use? What makes them easy?",
    "Which parts do you find hardest, or try to avoid? Why?",
    teacher
      ? "When you upload, grade, or give feedback, how do you know it has worked?"
      : "When you submit an assignment, how do you know it has arrived?",
    teacher
      ? "Have you ever worried about deleting or changing something by mistake? Tell me about it."
      : "Where do you look for feedback and grades? How easy is it to find them?",
    teacher
      ? "How do you feel about using the LMS during live sessions, with learners watching?"
      : "How do you feel when you have to use the LMS in front of classmates, for example in live sessions?",
    "When something goes wrong in the LMS, what do you usually do?",
    "Do you ever use other tools instead of the LMS for some tasks? Which ones and why?",
    "If you could change three things about the LMS, what would they be?",
    "Is there anything else about your experience with the LMS that you would like to add?",
  ];
  return {
    intro:
      "Conduct in Persian. Confirm consent to recording. Thank you for agreeing to talk with me. I am interested in your experience with the LMS, both the good and the difficult parts. There are no right or wrong answers, and this is not a test of your skills.",
    sections: [
      {
        id: newSectionId(),
        title: `${teacher ? "Teacher" : "Learner"} interview`,
        minutes: 40,
        questions: questions.map((q) => guideQuestion(q)),
      },
      {
        id: newSectionId(),
        title: "Think-aloud usability walkthrough",
        minutes: 20,
        goal: "Use a practice space where possible. Ask participants to say what they are looking for, thinking and feeling. They can stop or skip any task.",
        questions: WALKTHROUGH_TASKS[role].map((q) =>
          guideQuestion(
            q,
            [],
            "Record completion, time, backtracks, requests for help, checks after completion, emotion quotes, and design observations in the observation form.",
          ),
        ),
      },
    ],
    outro:
      "Thank you for your time. Remind the participant how to contact the researcher.",
  };
}

export function walkthroughForm(role: ThesisRole) {
  const rows = WALKTHROUGH_TASKS[role].flatMap((task, i) => [
    {
      page: `Task ${i + 1}`,
      type: "single_choice",
      question: "Task completed",
      description: task,
      options: ["Yes", "With help", "No", "Skipped"],
      required: true,
    },
    ...[
      "Time taken (seconds)",
      "Number of backtracks or wrong turns",
      "Requests for help",
      "Checks after completion",
    ].map((question) => ({
      page: `Task ${i + 1}`,
      type: "number",
      question,
      min: 0,
    })),
    {
      page: `Task ${i + 1}`,
      type: "long_text",
      question: "Verbal expressions of emotion (quote briefly)",
    },
    {
      page: `Task ${i + 1}`,
      type: "long_text",
      question: "Notes linking events to design features",
    },
  ]);
  const doc = buildForm(
    `${role} usability observation sheet`,
    [
      {
        page: "Session",
        type: "short_text",
        question: "Pseudonymous session code",
        required: true,
        description: "Use the session code, not the participant's name.",
      },
      ...rows,
    ].map((row) => questionRowSchema.parse(row)),
  );
  return doc;
}
