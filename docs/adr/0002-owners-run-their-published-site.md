# Owners run their published site themselves

A published tree is a website its owner runs, because Aner should have no hosting, no accounts and nobody else's family on a server. Aner only makes a file in the browser, in one of two forms: the family alone, for a Docker image that has the viewer in it, or a finished website, for hosts that only take files. What is private is taken out in Aner before the file is made, and never in the image, so nothing private leaves the owner's device.

## Considered Options

- **Aner hosts the trees.** Rejected because it needs a server and makes Aner responsible for other people's personal data.
- **Only the finished website.** It needs no server to look after, but the owner has to make the file again to get a new version of the viewer. With the image, the viewer and the family are updated without each other.
- **Only the Docker image.** This came first, and shuts out everyone who does not have a server.
- **A plugin for WordPress.** Put off, not rejected.

## Consequences

Sites that are already out there cannot be updated by Aner, so a newer viewer has to read older files, and what the image does when it starts has to be done in the browser as well for the finished website.
