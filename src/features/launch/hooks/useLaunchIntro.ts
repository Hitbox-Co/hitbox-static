import React from 'react';

// Once per JS process, not per mount: the root ErrorBoundary remounts the
// navigator on retry, and a fast refresh remounts it in development. Neither is
// a launch, so neither should play the intro again.
let played = false;

/** Whether the launch intro is still on screen, and the callback that ends it. */
export function useLaunchIntro() {
    const [visible, setVisible] = React.useState(() => !played);
    const finish = React.useCallback(() => {
        played = true;
        setVisible(false);
    }, []);
    return { visible, finish };
}
