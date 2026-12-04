<vstack
  padding={32}
  background={{
    linear: ["teal", "indigo"],
    start: "topLeading",
    end: "bottomTrailing",
  }}
  radius={24}
>
  <ios:glass-effect spacing={24}>
    <hstack spacing={24}>
      <sn-icon
        name="sf:scribble.variable"
        font="title"
        width={64}
        height={64}
        ios:glass-effect
      />
      <sn-icon
        name="sf:eraser.fill"
        font="title"
        width={64}
        height={64}
        ios:glass-effect
      />
      <sn-icon
        name="sf:paintbrush.fill"
        font="title"
        width={64}
        height={64}
        ios:glass-effect
      />
    </hstack>
  </ios:glass-effect>
</vstack>
