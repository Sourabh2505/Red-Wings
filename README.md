# Red Wings

A full-stack blood donation and blood bank inventory management application.

## Overview

- Role-based registration, login and protected dashboards
- Blood donation and inventory tracking
- Hospital, donor and organization management
- Inventory analytics and administration

## Technology stack

React, Redux Toolkit, Node.js, Express, MongoDB and Mongoose.

## Local setup

Install Node.js and configure a MongoDB database. In the repository root, install backend dependencies with `npm ci` and create a local `.env` file with `MONGO_URL`, `JWT_SECRET` and optionally `PORT` (defaults to 8080). Start the backend with `npm start`.

In a separate terminal, change to `client`, run `npm ci`, and configure `REACT_APP_BASEURL` in `client/.env` to point to the backend (for example, `http://localhost:8080`). Run `npm start` to start the React client.

Keep database credentials and JWT secrets out of version control.

The original project source and package metadata are preserved.
