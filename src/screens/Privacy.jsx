import { APP_NAME } from '../config.js'

export default function Privacy() {
  return (
    <div className="max-w-[62ch] space-y-5 pt-4">
      <h1 className="text-3xl">Privacy and your data</h1>
      <h2 className="text-xl">What we keep</h2>
      <p>Your study preferences, courses, notes, the original PDFs you upload, past questions with pictures of their pages, answers and progress. With an account, these are stored in our database and only your login can read them through the app. Without one, they stay in this browser.</p>
      <h2 className="text-xl">What goes to our AI provider</h2>
      <p>The text of your material, past questions, photos and practice answers are sent to Anthropic, which makes the lessons and feedback. Pages of a PDF with diagrams, code or very little text are also sent as pictures, so they can be read properly. Your name, email and survey answers are not sent. Leave private details out of your notes.</p>
      <h2 className="text-xl">What we don’t do</h2>
      <p>{APP_NAME} is a study tool. It does not ask for, guess or treat any diagnosis, and it does not predict exam questions. AI can make mistakes, so every card names the part of your notes to check it against.</p>
      <h2 className="text-xl">Deleting it</h2>
      <p>Open <a className="font-bold text-pen underline underline-offset-4" href="#/settings">Settings</a> and choose “Delete my data”. Removing one material from a course also deletes its PDF. Logging out clears any copy kept in this browser.</p>
    </div>
  )
}
