declare namespace App {
  interface Locals {
    cms?: import('./lib/cms/content').CmsRequest;
    preview?: boolean;
  }
}
