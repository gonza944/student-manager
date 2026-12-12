export const lessonMarkdownStyles = [
  "space-y-3 wrap-anywhere [&_a]:underline [&_blockquote]:border-s-2 [&_blockquote]:ps-3",
  "[&_h1]:text-3xl [&_h2]:text-2xl [&_h3]:text-xl [&_h4]:text-lg [&_h5]:text-base [&_:is(h1,h2,h3,h4,h5,h6)]:font-bold",
  "[&_img]:max-w-full [&_ol]:list-decimal [&_ul]:list-disc [&_:is(ol,ul)]:ps-6",
  "[&_.contains-task-list]:list-none [&_.task-list-item>input]:me-2",
  "[&_pre]:overflow-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-1",
  "[&_table]:table-fixed [&_table]:border-collapse [&_td]:min-w-20 [&_th]:min-w-20 [&_:is(td,th)]:border [&_:is(td,th)]:p-2 [&_th]:bg-muted",
].join(" ");
