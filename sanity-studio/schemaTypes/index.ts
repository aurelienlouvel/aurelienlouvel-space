import {tagType} from './tag'
import {roleType} from './role'
import {organisationType} from './organisation'
import {personType} from './person'
import {profileType} from './profile'
import {toolType} from './tool'
import {toolGroupType} from './toolGroup'
import {
  blockText,
  blockMedia,
  blockCard,
  blockFeatures,
  blockQuote,
  blockCallout,
  blockTools,
  blockIntegration,
  sectionType,
} from './sections'
import {artifactType} from './artifact'
import {contractTypeType} from './contractType'
import {experienceType} from './experience'
import {educationType} from './education'
import {volunteerType} from './volunteer'
import {sideProjectType} from './sideProject'
import {playCompositionType} from './playComposition'
import {awardType} from './award'
import {projectType} from './project'

export const schemaTypes = [
  // Reusable references
  tagType,
  roleType,
  organisationType,
  personType,
  // Block object types
  blockText,
  blockMedia,
  blockCard,
  blockFeatures,
  blockQuote,
  blockCallout,
  blockTools,
  blockIntegration,
  sectionType,
  // Documents
  artifactType,
  contractTypeType,
  experienceType,
  sideProjectType,
  playCompositionType,
  educationType,
  volunteerType,
  awardType,
  projectType,
  profileType,
  toolType,
  toolGroupType,
]
