Ryan and Ian wedding site
=========================

A plain static site. No build step and nothing running behind it.

  index.html     home
  travel.html    flights and hotels ("where to stay" jumps to the hotels)
  details.html   the weekend
  rsvp.html      RSVP placeholder
  i-spy.html     I Spy: drag the keepsakes around, tap one to see what it is
  js/ispy.js     the I Spy game (the clues and labels are in i-spy.html,
                 on each piece: data-clue and data-label)
  css/site.css   all styling (laptop layout + phone layout under 900px)
  fonts/         Paloma and Courier Prime (woff2)
  img/           images exported from the Figma file

To publish: upload this whole folder to any static host (Netlify, Cloudflare
Pages, Vercel, GitHub Pages, or your registrar's hosting) and point your
domain at it. Keep the folder structure as it is.

To edit copy: open the .html file and change the text. On laptop the line
breaks in paragraphs are the ones from the design (<br class="d">).
