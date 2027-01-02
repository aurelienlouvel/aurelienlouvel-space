import {tagType} from './tag'
import {roleType} from './role'
import {organisationType} from './organisation'
import {personType} from './person'
import {profileType} from './profile'
import {toolType} from './tool'
import {toolGroupType} from './toolGroup'
import {
  inlineTools,
  blockText,
  blockMedia,
  blockCard,
  blockFeatures,
  blockQuote,
  blockCallout,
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
import {playMarkType} from './playMark'
import {awardType} from './award'
import {projectType} from './project'

export const schemaTypes = [
  // Reusable references
  tagType,
  roleType,
  organisationType,
  personType,
  // Block object types
  inlineTools,
  blockText,
  blockMedia,
  blockCard,
  blockFeatures,
  blockQuote,
  blockCallout,
  blockIntegration,
  sectionType,
  // Documents
  artifactType,
  contractTypeType,
  experienceType,
  sideProjectType,
  playCompositionType,
  playMarkType,
  educationType,
  volunteerType,
  awardType,
  projectType,
  profileType,
  toolType,
  toolGroupType,
]
