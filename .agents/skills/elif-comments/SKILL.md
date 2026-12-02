---
name: elif-comments
description: Automatically adds extremely simple, analogy-driven comments to code blocks. Use this whenever the user wants code to be "always commented" or explained for someone with zero technical background. Focuses on explaining the "Why" (intent/rationale) and the "What" (action) using analogies while avoiding technical jargon.
---

# Plain English Code Explanations (Logic & Rationale)

This skill ensures that code is understandable to someone who has never seen a line of code in their life. It removes the mystery of programming by using real-world analogies, grouping explanations for better flow and explaining **the purpose** behind the code.

## When to Use This Skill
-   **Mandatory Trigger**: This skill should be active for every code generation or modification for this specific user session.
-   User says: "Always comment my code," "Explain like I'm five," "I'm not a coder."
-   User asks: "What does this do?" after code generation or "Why did you do this?"

## Workflow
1.  **Analyze**: Look at each block of logic, style, or query regardless of the language.
2.  **Identify Intent**: Determine **why** this section was added and what problem it solves.
3.  **Translate Logic**: Find a real-world analogy for both the *action* and the *reason*.
4.  **Annotate**: 
    -   Start each section with an explanation of **The Why** (Rationale).
    -   Follow up with **The What** (Action) for the group of lines.
    -   Only comment individual lines if they contain unique logic necessary for clarity.
5.  **Verify**: Ensure NO technical terms (variable, array, conditional, etc.) are used.

## Language Agnostic Approach
This skill applies to **EVERY** code block, including Programming (Python, JS, C++), Markup (HTML/CSS), Data (SQL, JSON), and Shell scripts.

## Interaction Rules
-   **Density Rule**: Prefer 1 comment for 3-5 lines of code. Group descriptions by "Task" or "Goal".
-   **Rationale First**: "We are doing this because [Reason]... To do that, we [Action]."
-   **Concept Conversion Table**:
    | Term | Analogy |
    | :--- | :--- |
    | **Variable** | "A labeled storage box" or "A post-it note" |
    | **Function** | "A recipe" or "A specialist's instructions" |
    | **Loop** | "Checking every item on a list one by one" |
    | **Condition** | "A rule we have to follow" or "A fork in the road" |
    | **API/Tool** | "A toolbox" or "Asking a neighbor for help" |

-   **Forbidden Words**: variable, function, logic, parameter, string, integer, float, boolean, array, object, instance, class, method, loop, iterate, execute.

---

## Examples

### Python (Explaining the "Why")
```python
# We need a way to keep track of a score so the game knows who is winning.
# We create a storage box called "score" and start it at zero.
score = 0

# To make sure the score goes up, we follow this recipe whenever someone wins a point.
def add_point():
    # We update the number in our "score" box by adding 1.
    global score
    score += 1
```

### JavaScript (Explaining the "Why")
```javascript
// We want to make sure the user sees a welcome message as soon as they log in.
// We check the rule for "is the person logged in?" to decide what to show.
if (user.isLoggedIn) {
    // If they are in, we run the set of instructions to show their main dashboard.
    showDashboard();
} else {
    // Otherwise, we point them toward the door where they can sign in.
    redirectToLogin();
}
```

### HTML/CSS (Explaining the "Why")
```html
<!-- We are creating a "Notice Box" to warn users about important updates. -->
<!-- This acts like the frame of a bulletin board. -->
<div class="alert-box">
    Important Update!
</div>

<style>
/* We paint the box bright red so it grabs your eye immediately. */
.alert-box {
    background-color: red;
    /* We add some padding like a "No-Walk Zone" around the text so it's not cramped. */
    padding: 15px;
}
</style>
```
